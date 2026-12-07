import { evaluateExercise } from '../daily-verbs/exercise-evaluation';
import { MAX_HINTS } from '../daily-verbs/day-one-session';
import {
  requireIdentifier, requireTimestamp, validateSessionDefinition,
  type AcceptedEvent, type BatchAcknowledgement, type DifficultyEvidence, type EventBatch,
  type LearningSession, type SessionCommand, type SessionDefinition,
} from './session-contracts';

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function copy<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value);
}

export class SessionConflict extends Error {
  constructor(public readonly code: 'revision-conflict' | 'event-conflict' | 'sequence-conflict', public readonly currentRevision: number) {
    super(code);
  }
}

export function createLearningSession(definition: SessionDefinition): LearningSession {
  validateSessionDefinition(definition);
  return freeze({
    definition: copy(definition), revision: 0, currentQuestionIndex: 0,
    status: 'in-progress' as const, completedAt: null, events: [],
    questionStates: definition.questions.map(q => ({
      id: q.id, attempts: 0, errors: 0, hintsUsed: 0, transcriptUsed: false, resolution: 'pending' as const,
    })),
  });
}

function applyNewEvent(session: LearningSession, command: SessionCommand, receivedAt: string): LearningSession {
  if (session.status === 'completed') throw new Error('La sesión ya está finalizada.');
  if (command.sequence !== session.revision + 1) throw new SessionConflict('sequence-conflict', session.revision);
  const payload = command.payload;
  const states = session.questionStates.map(state => ({ ...state }));
  let currentQuestionIndex = session.currentQuestionIndex;
  let status: LearningSession['status'] = session.status;
  let completedAt = session.completedAt;
  let outcome: AcceptedEvent['outcome'] = null;
  if (payload.type === 'session-completed') {
    if (states.some(q => q.resolution === 'pending') || currentQuestionIndex !== states.length - 1) {
      throw new Error('No se puede finalizar una sesión incompleta.');
    }
    status = 'completed'; completedAt = receivedAt;
  } else {
    const question = session.definition.questions[currentQuestionIndex];
    const state = states[currentQuestionIndex];
    if (payload.questionId !== question.id) throw new Error('La pregunta no es la actual.');
    if (payload.type === 'question-advanced') {
      if (state.resolution === 'pending' || currentQuestionIndex === states.length - 1) throw new Error('No se puede avanzar.');
      currentQuestionIndex++;
    } else {
      if (state.resolution !== 'pending') throw new Error('La pregunta ya está bloqueada.');
      switch (payload.type) {
        case 'answer-submitted': {
          const exercise = copy(question.exercise);
          // Reuse the existing corrector; answer/error are one atomic check.
          const result = evaluateExercise({ ...exercise, options: exercise.options?.map(o => ({ ...o })) }, payload.answer, command.occurredAt);
          state.attempts++;
          if (!result.isCorrect) state.errors++;
          else state.resolution = state.hintsUsed || state.transcriptUsed ? 'supported' : 'independent';
          outcome = result.isCorrect ? 'answer-correct' : 'answer-error';
          break;
        }
        case 'hint-requested':
          if (payload.hintNumber !== state.hintsUsed + 1 || payload.hintNumber > MAX_HINTS) throw new Error('Pista fuera de orden.');
          state.hintsUsed++; break;
        case 'transcript-requested':
          if (question.exercise.type !== 'listening' || state.transcriptUsed) throw new Error('Transcripción no disponible.');
          state.transcriptUsed = true; break;
        case 'solution-revealed':
          if (state.hintsUsed !== MAX_HINTS) throw new Error('Primero solicita las tres pistas.');
          state.resolution = 'revealed'; break;
        default: throw new Error('Evento no soportado.');
      }
    }
  }
  return freeze({ ...session, revision: session.revision + 1, currentQuestionIndex, status, completedAt,
    questionStates: states, events: [...session.events, { command: copy(command), receivedAt, outcome }],
  });
}

// Pure contract prototype, not an API or durable transaction. The future server
// must enforce ownership and persist event + state + revision atomically.
export function applySessionEvents(session: LearningSession, batch: EventBatch, receivedAt: string): BatchAcknowledgement {
  requireTimestamp(receivedAt);
  if (!Number.isSafeInteger(batch.expectedRevision) || batch.expectedRevision < 0 ||
      !Array.isArray(batch.events) || !batch.events.length) throw new Error('Lote inválido.');
  const known = new Map(session.events.map(event => [event.command.id, event.command]));
  const pending: SessionCommand[] = [];
  for (const command of batch.events) {
    requireIdentifier(command.id); requireTimestamp(command.occurredAt);
    if (command.sessionId !== session.definition.id) throw new Error('Sesión incorrecta.');
    if (!Number.isSafeInteger(command.sequence) || command.sequence < 1) throw new Error('Secuencia inválida.');
    const previous = known.get(command.id);
    if (previous) {
      if (canonical(previous) !== canonical(command)) throw new SessionConflict('event-conflict', session.revision);
    } else { known.set(command.id, command); pending.push(command); }
  }
  // Retrying already acknowledged events succeeds even with an old revision.
  if (pending.length && batch.expectedRevision !== session.revision) throw new SessionConflict('revision-conflict', session.revision);
  let next = session;
  for (const command of pending) next = applyNewEvent(next, command, receivedAt);
  return { session: next, revision: next.revision, acknowledgedEventIds: [...new Set(batch.events.map(e => e.id))] };
}

export function getLearningSessionReport(session: LearningSession) {
  const states = session.questionStates;
  const independentAnswers = states.filter(q => q.resolution === 'independent').length;
  const approval = session.definition.kind !== 'assessment' ? 'not-applicable' : session.status !== 'completed'
    ? 'pending' : independentAnswers >= session.definition.approvalPolicy.independentRequired ? 'passed' : 'not-passed';
  return {
    totalQuestions: states.length, finishedQuestions: states.filter(q => q.resolution !== 'pending').length,
    independentAnswers, supportedAnswers: states.filter(q => q.resolution === 'supported').length,
    revealedAnswers: states.filter(q => q.resolution === 'revealed').length,
    correctAnswers: states.filter(q => ['independent', 'supported'].includes(q.resolution)).length,
    firstTryCorrectAnswers: states.filter(q => ['independent', 'supported'].includes(q.resolution) && q.attempts === 1).length,
    attempts: states.reduce((sum, q) => sum + q.attempts, 0), errors: states.reduce((sum, q) => sum + q.errors, 0),
    hints: states.reduce((sum, q) => sum + q.hintsUsed, 0), transcriptions: states.filter(q => q.transcriptUsed).length,
    approval,
    // No decision on programmed review eligibility is made in this stage.
    masteryEffect: session.definition.kind === 'scheduled-review' ? 'pending-approval' : 'none',
  } as const;
}

export function getDifficultyEvidence(session: LearningSession): DifficultyEvidence[] {
  const evidence = new Map<string, DifficultyEvidence>();
  session.questionStates.forEach((state, index) => {
    if (!state.errors && !state.hintsUsed && !state.transcriptUsed && state.resolution !== 'revealed') return;
    const question = session.definition.questions[index];
    const verbId = question.exercise.verbId;
    const key = JSON.stringify([verbId, question.tense]);
    const previous = evidence.get(key);
    evidence.set(key, {
      verbId, tense: question.tense, questionIds: [...(previous?.questionIds ?? []), question.id],
      errors: (previous?.errors ?? 0) + state.errors,
      hintsUsed: (previous?.hintsUsed ?? 0) + state.hintsUsed,
      transcriptions: (previous?.transcriptions ?? 0) + Number(state.transcriptUsed),
      revealedSolutions: (previous?.revealedSolutions ?? 0) + Number(state.resolution === 'revealed'),
      resolutionPolicy: 'pending-approval',
    });
  });
  return [...evidence.values()];
}

// Recovery replays immutable historical content and accepted events, then checks
// the derived checkpoint. It does not trust cached totals or a new content bank.
export function restoreLearningSession(serialized: string): LearningSession {
  const snapshot = JSON.parse(serialized) as LearningSession;
  let restored = createLearningSession(copy(snapshot.definition) as SessionDefinition);
  if (!Array.isArray(snapshot.events)) throw new Error('Historial inválido.');
  for (const event of snapshot.events) {
    restored = applySessionEvents(restored, { expectedRevision: restored.revision, events: [copy(event.command)] }, event.receivedAt).session;
  }
  if (canonical(restored) !== canonical(snapshot)) throw new Error('El punto de recuperación no coincide con el historial.');
  return restored;
}
