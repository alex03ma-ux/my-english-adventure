import { describe, expect, test } from 'vitest';
import {
  advanceDayOneSession, createDayOneSession as createMixedSession, getDayOneSummary, mixPracticeExercises, revealListeningTranscript, submitDayOneAnswer,
} from './day-one-session';
import type { DailyVerbExercise } from './exercise.types';

// Synthetic identifiers only: these fixtures do not select educational verbs.
function questions(): DailyVerbExercise[] {
  return Array.from({ length: 15 }, (_, i) => ({
    id: `question-${i}`, verbId: `fixture-${Math.floor(i / 3)}`, type: 'multiple-choice',
    question: `Pregunta técnica ${i + 1}`,
    options: [{ id: 'right', text: 'Opción A' }, { id: 'wrong', text: 'Opción B' }],
    correctAnswer: 'right',
  }));
}
const date = '2026-11-12T12:00:00.000Z';

// Existing transition tests use an explicit fixture order, independently of
// mixing. Separate tests below exercise the real randomized session factory.
function createDayOneSession(lessonId: string, exercises: DailyVerbExercise[]): ReturnType<typeof createMixedSession> {
  const mixed = createMixedSession(lessonId, exercises);
  return { ...mixed, exercises: exercises.map(e => ({ ...e, options: e.options!.map(o => ({ ...o })) })) };
}
function seeded(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

describe('Mezcla de práctica independiente del contenido', () => {
  test('La transcripción es explícita, idempotente y no cambia intentos ni desbloquea preguntas', () => {
    const source = questions().map((e, i) => i % 3 === 0 ? { ...e, type: 'listening' as const } : e);
    let session = createMixedSession('listening', source, seeded(4));
    expect(session.transcriptExerciseIds).toEqual([]);
    for (const exercise of session.exercises) {
      const before = session;
      if (exercise.type === 'listening') {
        session = revealListeningTranscript(session, exercise.id);
        expect(session.attempts).toBe(before.attempts);
        expect(session.exercises).toBe(before.exercises);
        expect(session.solvedExerciseIds).toBe(before.solvedExerciseIds);
        expect(revealListeningTranscript(session, exercise.id)).toBe(session);
        expect(advanceDayOneSession(session, exercise.id)).toBe(session);
        session = submitDayOneAnswer(session, exercise.id, 'wrong', date);
        expect(advanceDayOneSession(session, exercise.id)).toBe(session);
      } else expect(revealListeningTranscript(session, exercise.id)).toBe(session);
      session = submitDayOneAnswer(session, exercise.id, 'right', date);
      expect(submitDayOneAnswer(session, exercise.id, 'right', date)).toBe(session);
      expect(getDayOneSummary(session)).toBeNull();
      session = advanceDayOneSession(session, exercise.id);
    }
    expect(getDayOneSummary(session)).toMatchObject({
      totalAttempts: 20, incorrectAttempts: 5, correctAnswers: 15, readingAlternatives: 5,
    });
    expect(revealListeningTranscript(session, session.exercises[14].id)).toBe(session);
  });
  test('Conserva textos, claves y tipos en una sesión mixta; cuenta escritura vacía, errores y aciertos', () => {
    const source = questions().map((exercise, i) => i % 3 === 0
      ? { ...exercise, type: 'fill-in-the-blank' as const, question: 'I ___ tomorrow.', options: undefined, correctAnswer: 'will work' }
      : exercise);
    const before = JSON.stringify(source);
    let session = createMixedSession('mixed', source, seeded(12));
    const order = session.exercises;
    expect(order.filter(e => e.type === 'fill-in-the-blank')).toHaveLength(5);
    for (const exercise of order) {
      const original = source.find(e => e.id === exercise.id)!;
      expect(exercise.question).toBe(original.question);
      expect(exercise.correctAnswer).toBe(original.correctAnswer);
      expect(exercise.type).toBe(original.type);
      if (exercise.type === 'fill-in-the-blank') {
        expect(exercise.options).toBeUndefined();
        expect(submitDayOneAnswer(session, exercise.id, '\t  ')).toBe(session);
        session = submitDayOneAnswer(session, exercise.id, 'will worked', date);
        expect(advanceDayOneSession(session, exercise.id)).toBe(session);
      }
      session = submitDayOneAnswer(session, exercise.id, exercise.type === 'fill-in-the-blank'
        ? ' WILL WORK ' : exercise.correctAnswer, date);
      expect(submitDayOneAnswer(session, exercise.id, exercise.correctAnswer, date)).toBe(session);
      expect(getDayOneSummary(session)).toBeNull();
      session = advanceDayOneSession(session, exercise.id);
      expect(session.exercises).toBe(order);
    }
    expect(getDayOneSummary(session)).toMatchObject({
      totalQuestions: 15, correctAnswers: 15, totalAttempts: 20, incorrectAttempts: 5, firstTryCorrectAnswers: 10,
    });
    expect(JSON.stringify(source)).toBe(before);
  });
  test('Mezcla sin pérdidas, intercala verbos y no modifica el origen', () => {
    const source = questions(); const before = JSON.stringify(source);
    for (let seed = 0; seed < 30; seed++) {
      const session = createMixedSession('local', source, seeded(seed));
      expect(session.exercises.map(e => e.id).sort()).toEqual(source.map(e => e.id).sort());
      expect(session.exercises.map(e => e.id)).not.toEqual(source.map(e => e.id));
      for (let i = 1; i < 15; i++) expect(session.exercises[i].verbId).not.toBe(session.exercises[i - 1].verbId);
      for (const e of session.exercises) {
        expect(e.options!.map(o => o.id).sort()).toEqual(['right', 'wrong']);
        expect(e.correctAnswer).toBe('right');
      }
    }
    expect(JSON.stringify(source)).toBe(before);
  });
  test('Nuevas sesiones pueden variar preguntas y posiciones de opciones', () => {
    const a = createMixedSession('local', questions(), seeded(1));
    const b = createMixedSession('local', questions(), seeded(2));
    expect(a.exercises.map(e => e.id)).not.toEqual(b.exercises.map(e => e.id));
    expect(a.exercises.map(e => e.options!.map(o => o.id))).not.toEqual(b.exercises.map(e => e.options!.map(o => o.id)));
  });
  test('Responder y avanzar no vuelven a mezclar preguntas ni opciones', () => {
    const original = createMixedSession('local', questions(), seeded(10));
    const id = original.exercises[0].id;
    const wrong = submitDayOneAnswer(original, id, 'wrong', date);
    const right = submitDayOneAnswer(wrong, id, 'right', date);
    const next = advanceDayOneSession(right, id);
    expect(wrong.exercises).toBe(original.exercises);
    expect(right.exercises).toBe(original.exercises);
    expect(next.exercises).toBe(original.exercises);
    expect(submitDayOneAnswer(right, id, 'right', date)).toBe(right);
  });
  test('Acepta otras colecciones sin leer días anteriores ni dominio', () => {
    const other = questions().slice(0, 6).map(e => ({ ...e, verbId: `other-${e.verbId}` }));
    const mixed = mixPracticeExercises(other, seeded(5));
    expect(mixed.map(e => e.id).sort()).toEqual(other.map(e => e.id).sort());
    expect(mixed.every(e => e.verbId.startsWith('other-'))).toBe(true);
    expect(() => mixPracticeExercises(other, () => 1)).toThrow('generador');
  });
});

describe('Sesión local del Día 1', () => {
  test('Exige cinco verbos, quince preguntas y tres por verbo', () => {
    expect(createDayOneSession('local', questions()).exercises).toHaveLength(15);
    expect(() => createDayOneSession('local', questions().slice(1))).toThrow();
    const unbalanced = questions();
    unbalanced[0].verbId = unbalanced[3].verbId;
    expect(() => createDayOneSession('local', unbalanced)).toThrow();
  });
  test('Rechaza preguntas duplicadas y contenido inválido', () => {
    const duplicate = questions();
    duplicate[1].id = duplicate[0].id;
    expect(() => createDayOneSession('local', duplicate)).toThrow();
    const invalid = questions();
    invalid[0].correctAnswer = 'missing';
    expect(() => createDayOneSession('local', invalid)).toThrow();
  });
  test('No permite avanzar sin acierto ni mostrar resumen prematuro', () => {
    let session = createDayOneSession('local', questions());
    expect(advanceDayOneSession(session, 'question-0')).toBe(session);
    session = submitDayOneAnswer(session, 'question-0', 'wrong', date);
    expect(advanceDayOneSession(session, 'question-0')).toBe(session);
    expect(getDayOneSummary(session)).toBeNull();
  });
  test('Registra errores y reintentos, sin mutar estados anteriores', () => {
    const initial = createDayOneSession('local', questions());
    const wrong = submitDayOneAnswer(initial, 'question-0', 'wrong', date);
    const right = submitDayOneAnswer(wrong, 'question-0', 'right', date);
    expect(initial.attempts).toHaveLength(0);
    expect(wrong.solvedExerciseIds).toHaveLength(0);
    expect(right.attempts.map(attempt => attempt.isCorrect)).toEqual([false, true]);
    expect(right.solvedExerciseIds).toEqual(['question-0']);
    expect(submitDayOneAnswer(right, 'question-0', 'right', date)).toBe(right);
    expect(submitDayOneAnswer(right, 'question-0', 'wrong', date)).toBe(right);
  });
  test('Ignora eventos atrasados y doble pulsación de Siguiente', () => {
    const solved = submitDayOneAnswer(createDayOneSession('local', questions()), 'question-0', 'right', date);
    const next = advanceDayOneSession(solved, 'question-0');
    expect(next.currentIndex).toBe(1);
    expect(advanceDayOneSession(next, 'question-0')).toBe(next);
    expect(submitDayOneAnswer(next, 'question-0', 'right', date)).toBe(next);
  });
  test('Selecciones vacías o ajenas no registran intentos', () => {
    const session = createDayOneSession('local', questions());
    expect(() => submitDayOneAnswer(session, 'question-0', '', date)).toThrow();
    expect(() => submitDayOneAnswer(session, 'question-0', 'missing', date)).toThrow();
    expect(session.attempts).toHaveLength(0);
  });
  test('Resume quince preguntas resueltas separando errores y aciertos iniciales', () => {
    let session = createDayOneSession('local', questions());
    session = submitDayOneAnswer(session, 'question-0', 'wrong', date);
    session = submitDayOneAnswer(session, 'question-0', 'wrong', date);
    for (let i = 0; i < 15; i++) {
      session = submitDayOneAnswer(session, `question-${i}`, 'right', date);
      expect(getDayOneSummary(session)).toBeNull();
      session = advanceDayOneSession(session, `question-${i}`);
    }
    expect(getDayOneSummary(session)).toMatchObject({
      totalQuestions: 15, correctAnswers: 15, totalAttempts: 17,
      incorrectAttempts: 2, firstTryCorrectAnswers: 14,
    });
    expect(submitDayOneAnswer(session, 'question-14', 'right', date)).toBe(session);
    expect(advanceDayOneSession(session, 'question-14')).toBe(session);
  });
  test('Una sesión nueva reinicia la práctica y aísla las opciones del origen', () => {
    const source = questions();
    const first = createDayOneSession('local', source);
    source[0].options![0].id = 'changed';
    expect(first.exercises[0].options![0].id).toBe('right');
    const fresh = createDayOneSession('local', questions());
    expect(fresh.currentIndex).toBe(0);
    expect(fresh.attempts).toEqual([]);
    expect(fresh.solvedExerciseIds).toEqual([]);
  });
});
