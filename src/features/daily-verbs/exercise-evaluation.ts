import type { DailyVerbExercise, ExerciseAttempt } from './exercise.types';

// In this local multiple-choice practice, correctAnswer and studentAnswer are
// option identifiers. Visible option text is never used as an answer key.
export function validateMultipleChoiceExercise(exercise: DailyVerbExercise): void {
  const options = exercise.options;
  if (exercise.type !== 'multiple-choice' || !exercise.id.trim() ||
      !exercise.verbId.trim() || !exercise.question.trim() || !options || options.length < 2 ||
      options.some(option => !option.id.trim() || !option.text.trim()) ||
      new Set(options.map(option => option.id)).size !== options.length ||
      !options.some(option => option.id === exercise.correctAnswer)) {
    throw new Error('El ejercicio de selección múltiple no es válido.');
  }
}

export function evaluateExercise(
  exercise: DailyVerbExercise,
  selectedOptionId: string,
  attemptedAt = new Date().toISOString(),
): ExerciseAttempt {
  validateMultipleChoiceExercise(exercise);
  if (!exercise.options!.some(option => option.id === selectedOptionId)) {
    throw new Error('Selecciona una opción válida antes de comprobar.');
  }
  if (!attemptedAt.trim() || !Number.isFinite(Date.parse(attemptedAt))) {
    throw new Error('La fecha del intento no es válida.');
  }
  return {
    exerciseId: exercise.id,
    studentAnswer: selectedOptionId,
    isCorrect: selectedOptionId === exercise.correctAnswer,
    attemptedAt,
  };
}
