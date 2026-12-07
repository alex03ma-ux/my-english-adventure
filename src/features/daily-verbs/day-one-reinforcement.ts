import { getDayOneSummary, type DayOneSession } from './day-one-session';
import { selectSmartReview } from './smart-review';

// These candidates describe only this local practice, never persisted mastery.
// Priorities: revealed solutions, errors, hints, then alternative transcription.
export function selectDayOneDifficulties(source: DayOneSession) {
  if (!getDayOneSummary(source)) return [];
  const difficulties = source.exercises.map(exercise => ({
    exercise,
    revealed: Number(source.revealedExerciseIds.includes(exercise.id)),
    errors: source.attempts.filter(a => a.exerciseId === exercise.id && !a.isCorrect).length,
    hints: source.hintCounts[exercise.id] ?? 0,
    transcript: Number(source.transcriptExerciseIds.includes(exercise.id)),
  })).filter(d => d.revealed || d.errors || d.hints || d.transcript)
    .sort((a, b) => b.revealed - a.revealed || b.errors - a.errors || b.hints - a.hints || b.transcript - a.transcript);
  const verbIds = [...new Set(difficulties.map(d => d.exercise.verbId))];
  if (!verbIds.length) return [];
  const candidates = verbIds.map(verbId => ({
    studentId: 'local-practice', verbId, successfulReviewDates: [], needsReinforcement: true,
  }));
  const prioritized = selectSmartReview(candidates, verbIds.length);
  return prioritized.flatMap(candidate => difficulties
    .filter(d => d.exercise.verbId === candidate.verbId).map(d => d.exercise));
}

export function createDayOneReinforcement(source: DayOneSession): DayOneSession | null {
  const exercises = selectDayOneDifficulties(source);
  if (!exercises.length) return null;
  return {
    lessonId: `${source.lessonId}-reinforcement`,
    exercises: exercises.map(exercise => ({ ...exercise,
      ...(exercise.options ? { options: exercise.options.map(option => ({ ...option })) } : {}),
    })),
    currentIndex: 0, attempts: [], solvedExerciseIds: [], transcriptExerciseIds: [],
    hintCounts: {}, revealedExerciseIds: [], phase: 'practice',
  };
}
