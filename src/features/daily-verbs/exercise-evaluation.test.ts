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
    expect(() => evaluateExercise({ ...exercise, type: 'listening' }, 'a', date)).toThrow();
  });
  test('Rechaza una fecha inválida sin alterar el ejercicio', () => {
    const before = JSON.stringify(exercise);
    expect(() => evaluateExercise(exercise, 'a', 'sin-fecha')).toThrow();
    expect(JSON.stringify(exercise)).toBe(before);
  });
});
