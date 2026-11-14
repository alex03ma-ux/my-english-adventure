import { describe, expect, test } from 'vitest';
import { evaluateExercise } from './exercise-evaluation';
import type { DailyVerbExercise } from './exercise.types';

const exercise: DailyVerbExercise = {
  id: 'fixture-question', verbId: 'fixture-verb', type: 'multiple-choice',
  question: 'Pregunta técnica de prueba',
  options: [{ id: 'a', text: 'Respuesta' }, { id: 'b', text: 'Respuesta' }],
  correctAnswer: 'a',
};
const date = '2026-11-12T12:00:00.000Z';

describe('Corrección local por identificador de opción', () => {
  test('Distingue opciones con el mismo texto y registra el intento correcto', () => {
    expect(evaluateExercise(exercise, 'a', date)).toEqual({
      exerciseId: exercise.id, studentAnswer: 'a', isCorrect: true, attemptedAt: date,
    });
    expect(evaluateExercise(exercise, 'b', date).isCorrect).toBe(false);
  });
  test.each(['', 'otra-opcion'])('Rechaza una selección inválida: %s', answer => {
    expect(() => evaluateExercise(exercise, answer, date)).toThrow('opción válida');
  });
  test('Rechaza una clave de respuesta inexistente', () => {
    expect(() => evaluateExercise({ ...exercise, correctAnswer: 'c' }, 'a', date)).toThrow();
  });
  test('Rechaza opciones duplicadas y tipos aún no implementados', () => {
    expect(() => evaluateExercise({ ...exercise, options: [exercise.options![0], exercise.options![0]] }, 'a', date)).toThrow();
    expect(() => evaluateExercise({ ...exercise, type: 'translation' }, 'a', date)).toThrow();
  });
  test('Rechaza una fecha inválida sin alterar el ejercicio', () => {
    const before = JSON.stringify(exercise);
    expect(() => evaluateExercise(exercise, 'a', 'sin-fecha')).toThrow();
    expect(JSON.stringify(exercise)).toBe(before);
  });
});

describe('Evaluación auditiva por identificadores de significado', () => {
  const listening: DailyVerbExercise = {
    id: 'audio', verbId: 'go', type: 'listening', question: 'I ___ yesterday.',
    options: [{ id: 'meaning-a', text: 'Fui ayer.' }, { id: 'meaning-b', text: 'Iré mañana.' }, { id: 'meaning-c', text: 'Voy cada día.' }],
    correctAnswer: 'meaning-a',
  };
  test('Acepta solo el identificador correcto y registra errores', () => {
    expect(evaluateExercise(listening, 'meaning-a', date).isCorrect).toBe(true);
    expect(evaluateExercise(listening, 'meaning-b', date).isCorrect).toBe(false);
    expect(() => evaluateExercise(listening, 'Fui ayer.', date)).toThrow();
    expect(() => evaluateExercise(listening, '', date)).toThrow();
  });
  test('Rechaza escucha sin opciones o con una clave inexistente', () => {
    expect(() => evaluateExercise({ ...listening, options: undefined }, 'meaning-a', date)).toThrow();
    expect(() => evaluateExercise({ ...listening, correctAnswer: 'missing' }, 'meaning-a', date)).toThrow();
  });
});

describe('Corrección estricta de escritura, separada de los IDs de opción', () => {
  const written: DailyVerbExercise = {
    id: 'written', verbId: 'work', type: 'fill-in-the-blank',
    question: 'I ___ tomorrow.', correctAnswer: 'will work',
  };
  test.each(['will work', ' WILL WORK ', '\tWill Work\n'])('Acepta espacios exteriores y mayúsculas: %s', answer => {
    const result = evaluateExercise(written, answer, date);
    expect(result.isCorrect).toBe(true);
    expect(result.studentAnswer).toBe(answer);
  });
  test.each(['', '   ', '\t\n'])('Rechaza escritura vacía: %s', answer => {
    expect(() => evaluateExercise(written, answer, date)).toThrow('Escribe');
  });
  test.each(['will worked', 'work', 'I will work', 'will work.', 'will  work', 'will\twork', 'work-option-2'])('No acepta una forma distinta: %s', answer => {
    expect(evaluateExercise(written, answer, date).isCorrect).toBe(false);
  });
  test('No interpreta textos como identificadores ni IDs como texto', () => {
    expect(() => evaluateExercise(exercise, 'Respuesta', date)).toThrow('opción');
    expect(evaluateExercise(written, 'a', date).isCorrect).toBe(false);
    expect(() => evaluateExercise({ ...written, options: exercise.options }, 'will work', date)).toThrow();
  });
  test('Rechaza una clave vacía, puntuación en la clave y fecha inválida', () => {
    expect(() => evaluateExercise({ ...written, correctAnswer: '' }, 'a', date)).toThrow();
    expect(() => evaluateExercise({ ...written, correctAnswer: 'will work.' }, 'a', date)).toThrow();
    expect(() => evaluateExercise(written, 'will work', 'sin-fecha')).toThrow('fecha');
  });
});
