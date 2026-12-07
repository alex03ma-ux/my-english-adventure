import { VERBS_PER_DAY, validateDailyAssignment } from './daily-progress';
import { evaluateExercise, validatePracticeExercise } from './exercise-evaluation';
import type { DailyPracticeResult, DailyVerbExercise, ExerciseAttempt } from './exercise.types';

export const QUESTIONS_PER_VERB = 3;
export const DAY_ONE_QUESTION_COUNT = VERBS_PER_DAY * QUESTIONS_PER_VERB;
export const MAX_HINTS = 3;
export const TEMPORARY_PROGRESS_NOTICE =
  'Práctica local: el progreso es temporal y se pierde al salir o recargar. No se guarda en tu cuenta.';

export interface DayOneSession {
  lessonId: string;
  exercises: readonly DailyVerbExercise[];
  currentIndex: number;
  attempts: readonly ExerciseAttempt[];
  solvedExerciseIds: readonly string[];
  transcriptExerciseIds: readonly string[];
  hintCounts: Readonly<Record<string, number>>;
  revealedExerciseIds: readonly string[];
  phase: 'practice' | 'completed';
}

export interface DayOneSummary extends DailyPracticeResult {
  totalAttempts: number;
  incorrectAttempts: number;
  firstTryCorrectAnswers: number;
  readingAlternatives: number;
  finishedQuestions: number;
  independentAnswers: number;
  hintedAnswers: number;
  transcriptOnlyAnswers: number;
  revealedAnswers: number;
  totalHints: number;
}

export type DayOneResolution = 'pending' | 'independent' | 'hinted' | 'transcript' | 'revealed';

export function getDayOneResolution(session: DayOneSession, exerciseId: string): DayOneResolution {
  if (session.revealedExerciseIds.includes(exerciseId)) return 'revealed';
  if (!session.solvedExerciseIds.includes(exerciseId)) return 'pending';
  if ((session.hintCounts[exerciseId] ?? 0) > 0) return 'hinted';
  return session.transcriptExerciseIds.includes(exerciseId) ? 'transcript' : 'independent';
}

export function requestDayOneHint(session: DayOneSession, exerciseId: string): DayOneSession {
  const count = session.hintCounts[exerciseId] ?? 0;
  if (session.phase !== 'practice' || session.exercises[session.currentIndex]?.id !== exerciseId ||
      getDayOneResolution(session, exerciseId) !== 'pending' || count >= MAX_HINTS) return session;
  return { ...session, hintCounts: { ...session.hintCounts, [exerciseId]: count + 1 } };
}

export function revealDayOneAnswer(session: DayOneSession, exerciseId: string): DayOneSession {
  if (session.phase !== 'practice' || session.exercises[session.currentIndex]?.id !== exerciseId ||
      getDayOneResolution(session, exerciseId) !== 'pending' || (session.hintCounts[exerciseId] ?? 0) !== MAX_HINTS) return session;
  return { ...session, revealedExerciseIds: [...session.revealedExerciseIds, exerciseId] };
}

function finishedCount(session: DayOneSession): number {
  return new Set([...session.solvedExerciseIds, ...session.revealedExerciseIds]).size;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new Error('El generador aleatorio debe devolver un valor entre 0 y 1, sin incluir 1.');
    }
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Content-independent: future callers may supply another approved collection.
// This does not select previous days or read mastery. Each round draws at most
// one question per verb; options and questions are copied, never changed in place.
export function mixPracticeExercises<T extends DailyVerbExercise>(
  exercises: readonly T[], random: () => number = Math.random,
): T[] {
  const ids = [...new Set(exercises.map(exercise => exercise.verbId))];
  const groups = new Map(ids.map(id => [id, shuffled(exercises.filter(e => e.verbId === id), random)]));
  const result: T[] = [];
  while ([...groups.values()].some(group => group.length > 0)) {
    const round = shuffled(ids.filter(id => groups.get(id)!.length > 0), random);
    if (round.length > 1 && round[0] === result.at(-1)?.verbId) {
      [round[0], round[1]] = [round[1], round[0]];
    }
    for (const id of round) {
      const exercise = groups.get(id)!.shift()!;
      result.push({
        ...exercise,
        ...(['multiple-choice', 'listening'].includes(exercise.type)
          ? { options: shuffled(exercise.options!.map(option => ({ ...option })), random) }
          : {}),
      });
    }
  }
  return result;
}

// Session objects live only in the caller's memory. No student account,
// persistence, calendar advancement or mastery changes are performed here.
export function createDayOneSession(
  lessonId: string,
  exercises: readonly DailyVerbExercise[],
  random: () => number = Math.random,
): DayOneSession {
  const verbIds = [...new Set(exercises.map(exercise => exercise.verbId))];
  const assignmentValid = validateDailyAssignment({
    id: lessonId, studentId: 'local-practice', dayNumber: 1,
    verbIds, status: 'pending', assignedAt: '',
  });
  if (!lessonId.trim() || !assignmentValid || exercises.length !== DAY_ONE_QUESTION_COUNT ||
      new Set(exercises.map(exercise => exercise.id)).size !== exercises.length ||
      verbIds.some(id => exercises.filter(exercise => exercise.verbId === id).length !== QUESTIONS_PER_VERB)) {
    throw new Error('El Día 1 requiere cinco verbos y tres preguntas diferentes por verbo.');
  }
  exercises.forEach(validatePracticeExercise);
  return {
    lessonId,
    exercises: mixPracticeExercises(exercises, random),
    currentIndex: 0, attempts: [], solvedExerciseIds: [], transcriptExerciseIds: [],
    hintCounts: {}, revealedExerciseIds: [], phase: 'practice',
  };
}

export function revealListeningTranscript(session: DayOneSession, exerciseId: string): DayOneSession {
  const exercise = session.exercises[session.currentIndex];
  if (session.phase !== 'practice' || exercise?.id !== exerciseId || exercise.type !== 'listening' ||
      getDayOneResolution(session, exerciseId) !== 'pending' || session.transcriptExerciseIds.includes(exerciseId)) return session;
  return { ...session, transcriptExerciseIds: [...session.transcriptExerciseIds, exerciseId] };
}

export function submitDayOneAnswer(
  session: DayOneSession,
  exerciseId: string,
  studentAnswer: string,
  attemptedAt?: string,
): DayOneSession {
  const exercise = session.exercises[session.currentIndex];
  // Ignore stale UI events and repeated submissions of already solved questions.
  if (session.phase !== 'practice' || exercise?.id !== exerciseId ||
      getDayOneResolution(session, exerciseId) !== 'pending') return session;
  if (exercise.type === 'fill-in-the-blank' && !studentAnswer.trim()) return session;
  const attempt = evaluateExercise(exercise, studentAnswer, attemptedAt);
  return {
    ...session,
    attempts: [...session.attempts, attempt],
    solvedExerciseIds: attempt.isCorrect
      ? [...session.solvedExerciseIds, exerciseId]
      : session.solvedExerciseIds,
  };
}

export function advanceDayOneSession(session: DayOneSession, exerciseId: string): DayOneSession {
  return session.exercises.length === DAY_ONE_QUESTION_COUNT ? advancePracticeSession(session, exerciseId) : session;
}

// Shared mechanics for a local subset; this does not complete an official day.
export function advancePracticeSession(session: DayOneSession, exerciseId: string): DayOneSession {
  if (session.phase !== 'practice' || session.exercises[session.currentIndex]?.id !== exerciseId ||
      getDayOneResolution(session, exerciseId) === 'pending') return session;
  if (session.currentIndex === session.exercises.length - 1) {
    return finishedCount(session) === session.exercises.length
      ? { ...session, phase: 'completed' } : session;
  }
  return { ...session, currentIndex: session.currentIndex + 1 };
}

export function getDayOneSummary(session: DayOneSession): DayOneSummary | null {
  return session.exercises.length === DAY_ONE_QUESTION_COUNT ? getPracticeSummary(session) : null;
}

export function getPracticeSummary(session: DayOneSession): DayOneSummary | null {
  if (!session.exercises.length || session.phase !== 'completed' || finishedCount(session) !== session.exercises.length) return null;
  const firstAttempts = new Map<string, ExerciseAttempt>();
  for (const attempt of session.attempts) {
    if (!firstAttempts.has(attempt.exerciseId)) firstAttempts.set(attempt.exerciseId, attempt);
  }
  return {
    lessonId: session.lessonId,
    totalQuestions: session.exercises.length,
    correctAnswers: session.solvedExerciseIds.length,
    totalAttempts: session.attempts.length,
    incorrectAttempts: session.attempts.filter(attempt => !attempt.isCorrect).length,
    firstTryCorrectAnswers: [...firstAttempts.values()].filter(attempt => attempt.isCorrect &&
      !session.revealedExerciseIds.includes(attempt.exerciseId)).length,
    readingAlternatives: session.transcriptExerciseIds.length,
    finishedQuestions: finishedCount(session),
    independentAnswers: session.exercises.filter(e => getDayOneResolution(session, e.id) === 'independent').length,
    hintedAnswers: session.exercises.filter(e => getDayOneResolution(session, e.id) === 'hinted').length,
    transcriptOnlyAnswers: session.exercises.filter(e => getDayOneResolution(session, e.id) === 'transcript').length,
    revealedAnswers: session.revealedExerciseIds.length,
    totalHints: Object.values(session.hintCounts).reduce((sum, count) => sum + count, 0),
    attempts: session.attempts.map(attempt => ({ ...attempt })),
  };
}
