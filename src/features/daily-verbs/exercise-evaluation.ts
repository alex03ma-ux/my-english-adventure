import type { DailyVerbExercise, ExerciseAttempt } from './exercise.types';

// Multiple choice compares option IDs; writing compares actual English text.
export function validateMultipleChoiceExercise(exercise: DailyVerbExercise): void {
  const options = exercise.options;
  if (!['multiple-choice', 'listening'].includes(exercise.type) || !exercise.id.trim() ||
      !exercise.verbId.trim() || !exercise.question.trim() || !options || options.length < 2 ||
      options.some(option => !option.id.trim() || !option.text.trim()) ||
      new Set(options.map(option => option.id)).size !== options.length ||
      !options.some(option => option.id === exercise.correctAnswer)) {
    throw new Error('El ejercicio de selección múltiple no es válido.');
  }
}

export function validatePracticeExercise(exercise: DailyVerbExercise): void {
  if (exercise.type === 'multiple-choice' || exercise.type === 'listening') return validateMultipleChoiceExercise(exercise);
  if (exercise.type !== 'fill-in-the-blank' || !exercise.id.trim() ||
      !exercise.verbId.trim() || !exercise.question.trim() ||
      exercise.question.split('___').length !== 2 || !exercise.correctAnswer.trim() ||
      !/^[a-z]+(?: [a-z]+)*$/i.test(exercise.correctAnswer) || exercise.options !== undefined) {
    throw new Error('El ejercicio de escritura no es válido.');
  }
}

export function normalizeWrittenAnswer(answer: string): string {
  return answer.trim().toLowerCase();
}

export function evaluateExercise(
  exercise: DailyVerbExercise,
  studentAnswer: string,
  attemptedAt = new Date().toISOString(),
): ExerciseAttempt {
  validatePracticeExercise(exercise);
  let isCorrect: boolean;
  if (exercise.type === 'multiple-choice' || exercise.type === 'listening') {
    if (!exercise.options!.some(option => option.id === studentAnswer)) {
      throw new Error('Selecciona una opción válida antes de comprobar.');
    }
    isCorrect = studentAnswer === exercise.correctAnswer;
  } else {
    const normalized = normalizeWrittenAnswer(studentAnswer);
    if (!normalized) throw new Error('Escribe una respuesta antes de comprobar.');
    isCorrect = normalized === normalizeWrittenAnswer(exercise.correctAnswer);
  }
  if (!attemptedAt.trim() || !Number.isFinite(Date.parse(attemptedAt))) {
    throw new Error('La fecha del intento no es válida.');
  }
  return {
    exerciseId: exercise.id,
    studentAnswer,
    isCorrect,
    attemptedAt,
  };
}
