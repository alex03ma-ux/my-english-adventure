import type { DailyVerbExercise } from '../daily-verbs/exercise.types';
import { validatePracticeExercise } from '../daily-verbs/exercise-evaluation';
import { DAY_ONE_QUESTION_COUNT, MAX_HINTS } from '../daily-verbs/day-one-session';
import { REQUIRED_INDEPENDENT_ANSWERS } from '../daily-verbs/day-one-attempts';

export type SessionKind = 'assessment' | 'voluntary-review' | 'scheduled-review';
export type Resolution = 'pending' | 'independent' | 'supported' | 'revealed';
export type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

export interface ContentReference { id: string; version: string }
export interface LessonReference extends ContentReference { dayNumber: number }
export interface ApprovalPolicy { version: string; questionCount: number; independentRequired: number }
export const DAY_ONE_APPROVAL_POLICY: Readonly<ApprovalPolicy> = Object.freeze({
  version: 'day-one-independent-v1', questionCount: DAY_ONE_QUESTION_COUNT,
  independentRequired: REQUIRED_INDEPENDENT_ANSWERS,
});

// Internal snapshot, including the answer key. This is NOT a public API DTO.
// The API must expose a filtered view and evaluate against its trusted copy.
export interface QuestionDefinition {
  id: string;
  position: number;
  bank: ContentReference;
  lesson: LessonReference;
  contentVersion: string;
  evaluatorVersion: 'existing-exercises-v1';
  tense: string; // Extensible to later levels; not limited to three tenses.
  englishSentence: string;
  spanishSentence: string;
  hints: [string, string, string];
  exercise: DailyVerbExercise;
}

interface SessionBase {
  schemaVersion: 1;
  id: string;
  studentId: string; // Must come from authenticated server context, never trusted from a request.
  courseId: string;
  level: string;
  createdAt: string;
  questions: QuestionDefinition[]; // Array order equals position and includes fixed option order.
}
export type SessionDefinition = SessionBase & ({
  kind: 'assessment'; assignmentId: string; attemptNumber: number;
  lesson: LessonReference; bank: ContentReference; approvalPolicy: ApprovalPolicy;
} | {
  kind: 'voluntary-review' | 'scheduled-review';
  assignmentId?: never; attemptNumber?: never; approvalPolicy?: never;
  lesson?: never; bank?: never; // Reviews may span lessons and banks: see each question.
});

export type QuestionEvent =
  | { type: 'answer-submitted'; questionId: string; answer: string }
  | { type: 'hint-requested'; questionId: string; hintNumber: number }
  | { type: 'transcript-requested'; questionId: string }
  | { type: 'solution-revealed'; questionId: string }
  | { type: 'question-advanced'; questionId: string };
export interface SessionCommand {
  id: string; // Generated once by the future caller and reused on every retry.
  sessionId: string;
  sequence: number; // Contiguous per session; client time does not determine order.
  occurredAt: string;
  payload: QuestionEvent | { type: 'session-completed' };
}
export interface AcceptedEvent {
  command: SessionCommand;
  receivedAt: string;
  // Error is derived from one checked answer, not a second incrementing command.
  outcome: 'answer-correct' | 'answer-error' | null;
}
export interface QuestionState {
  id: string; attempts: number; errors: number; hintsUsed: number;
  transcriptUsed: boolean; resolution: Resolution;
}
export interface LearningSession {
  definition: DeepReadonly<SessionDefinition>;
  revision: number;
  currentQuestionIndex: number;
  status: 'in-progress' | 'completed';
  completedAt: string | null;
  questionStates: readonly Readonly<QuestionState>[];
  events: readonly DeepReadonly<AcceptedEvent>[];
}
export interface EventBatch { expectedRevision: number; events: readonly SessionCommand[] }
export interface BatchAcknowledgement {
  session: LearningSession; revision: number; acknowledgedEventIds: readonly string[];
}
export interface DifficultyEvidence {
  verbId: string; tense: string; questionIds: readonly string[];
  errors: number; hintsUsed: number; transcriptions: number; revealedSolutions: number;
  // No new rule for clearing difficulties is implied by a later correct answer.
  resolutionPolicy: 'pending-approval';
}

export function requireIdentifier(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) throw new Error('Identificador inválido.');
}
export function requireTimestamp(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new Error('Fecha inválida: se requiere UTC ISO con milisegundos.');
  }
}
function text(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Texto vacío.');
}
function reference(value: ContentReference) {
  requireIdentifier(value?.id); requireIdentifier(value?.version);
}
function lesson(value: LessonReference) {
  reference(value);
  if (!Number.isSafeInteger(value.dayNumber) || value.dayNumber < 1) throw new Error('Día inválido.');
}

export function validateSessionDefinition(definition: SessionDefinition): void {
  if (definition?.schemaVersion !== 1) throw new Error('Versión de contrato no soportada.');
  for (const value of [definition.id, definition.studentId, definition.courseId, definition.level]) requireIdentifier(value);
  requireTimestamp(definition.createdAt);
  if (!['assessment', 'voluntary-review', 'scheduled-review'].includes(definition.kind)) throw new Error('Tipo de sesión inválido.');
  if (!Array.isArray(definition.questions) || !definition.questions.length) throw new Error('Faltan preguntas.');
  if (new Set(definition.questions.map(q => q.id)).size !== definition.questions.length) throw new Error('Preguntas duplicadas.');
  definition.questions.forEach((q, index) => {
    requireIdentifier(q.id); requireIdentifier(q.contentVersion); requireIdentifier(q.tense);
    reference(q.bank); lesson(q.lesson);
    if (q.position !== index || q.evaluatorVersion !== 'existing-exercises-v1') throw new Error('Orden o corrector inválido.');
    for (const value of [q.englishSentence, q.spanishSentence, q.exercise?.explanation]) text(value);
    if (!Array.isArray(q.hints) || q.hints.length !== MAX_HINTS) throw new Error('Se requieren tres pistas.');
    q.hints.forEach(text);
    validatePracticeExercise(q.exercise);
    if (q.exercise.options && new Set(q.exercise.options.map(o => o.text.trim().toLowerCase())).size !== q.exercise.options.length) {
      throw new Error('Opciones de texto duplicadas.');
    }
  });
  if (definition.kind === 'assessment') {
    requireIdentifier(definition.assignmentId); reference(definition.bank); lesson(definition.lesson);
    requireIdentifier(definition.approvalPolicy?.version);
    const policy = definition.approvalPolicy;
    if (!Number.isSafeInteger(definition.attemptNumber) || definition.attemptNumber < 1 ||
        policy.questionCount !== definition.questions.length || !Number.isSafeInteger(policy.independentRequired) ||
        policy.independentRequired < 1 || policy.independentRequired > policy.questionCount) throw new Error('Política o intento inválido.');
    if (policy.version === DAY_ONE_APPROVAL_POLICY.version && (policy.questionCount !== DAY_ONE_APPROVAL_POLICY.questionCount ||
        policy.independentRequired !== DAY_ONE_APPROVAL_POLICY.independentRequired)) throw new Error('El Día 1 requiere 12 de 15 independientes.');
    if (definition.questions.some(q => q.bank.id !== definition.bank.id || q.bank.version !== definition.bank.version ||
        q.lesson.id !== definition.lesson.id || q.lesson.version !== definition.lesson.version || q.lesson.dayNumber !== definition.lesson.dayNumber)) {
      throw new Error('El contenido no corresponde a la evaluación.');
    }
  } else if (definition.assignmentId !== undefined || definition.attemptNumber !== undefined || definition.approvalPolicy !== undefined ||
      definition.bank !== undefined || definition.lesson !== undefined) throw new Error('Un repaso no es un intento de evaluación.');
}
