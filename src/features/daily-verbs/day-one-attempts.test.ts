import { describe, expect, test } from 'vitest';
import {
  createDayOneAttempt, getDayOneAttemptResult, getDayOneBank,
  getDayOneBankExercises, retryDayOneAttempt, type DayOneAttempt,
} from './day-one-attempts';
import {
  advanceDayOneSession, advancePracticeSession, getPracticeSummary,
  requestDayOneHint, revealDayOneAnswer, revealListeningTranscript, submitDayOneAnswer,
} from './day-one-session';
import { createDayOneReinforcement } from './day-one-reinforcement';
import { DAY_ONE_EXERCISES } from './day-one-content';

function finish(attempt: DayOneAttempt, independent: number): DayOneAttempt {
  let session = attempt.session;
  for (let index = 0; index < 15; index++) {
    const exercise = session.exercises[session.currentIndex];
    if (index >= independent) session = requestDayOneHint(session, exercise.id);
    session = submitDayOneAnswer(session, exercise.id, exercise.correctAnswer);
    session = advanceDayOneSession(session, exercise.id);
  }
  return { ...attempt, session };
}

describe('Reintentos temporales del Día 1', () => {
  test('El primer intento utiliza solamente el banco original', () => {
    const attempt = createDayOneAttempt();
    expect(attempt).toMatchObject({ number: 1, bank: 'Original', history: [] });
    expect(new Set(attempt.session.exercises.map(e => e.id))).toEqual(new Set(DAY_ONE_EXERCISES.map(e => e.id)));
    expect(getDayOneAttemptResult(attempt)).toBeNull();
    expect(retryDayOneAttempt(attempt)).toBe(attempt);
  });

  test('Rota A, B, C y reutiliza sin repetir inmediatamente ni inventar preguntas', () => {
    let attempt = createDayOneAttempt();
    const banks = [attempt.bank];
    for (let i = 0; i < 7; i++) {
      const previous = finish(attempt, 0);
      const snapshot = JSON.stringify(previous);
      attempt = retryDayOneAttempt(previous);
      banks.push(attempt.bank);
      expect(attempt.bank).not.toBe(previous.bank);
      expect(attempt.number).toBe(previous.number + 1);
      expect(attempt.session.exercises).toHaveLength(15);
      expect(new Set(attempt.session.exercises.map(e => e.id))).toEqual(new Set(getDayOneBankExercises(attempt.bank).map(e => e.id)));
      for (const type of ['multiple-choice', 'translation', 'listening']) {
        expect(attempt.session.exercises.filter(e => e.type === type)).toHaveLength(5);
      }
      expect(JSON.stringify(previous)).toBe(snapshot);
    }
    expect(banks).toEqual(['Original', 'A', 'B', 'C', 'A', 'B', 'C', 'A']);
  });

  test.each([0, 11, 12, 15])('Calcula el 80 %% con %i respuestas independientes de este intento', independent => {
    const attempt = finish(createDayOneAttempt(), independent);
    expect(getDayOneAttemptResult(attempt)).toMatchObject({
      independentAnswers: independent, reachedTarget: independent >= 12,
      percentage: independent / 15 * 100,
    });
    if (independent >= 12) expect(retryDayOneAttempt(attempt)).toBe(attempt);
  });

  test('Un intento nuevo no hereda ayudas, errores, soluciones ni aciertos del anterior', () => {
    let first = createDayOneAttempt();
    let session = first.session;
    const exercise = session.exercises[0];
    for (let i = 0; i < 3; i++) session = requestDayOneHint(session, exercise.id);
    session = revealDayOneAnswer(session, exercise.id);
    session = advanceDayOneSession(session, exercise.id);
    while (session.phase !== 'completed') {
      const current = session.exercises[session.currentIndex];
      if (current.type === 'listening') session = revealListeningTranscript(session, current.id);
      session = requestDayOneHint(session, current.id);
      session = submitDayOneAnswer(session, current.id, current.correctAnswer);
      session = advanceDayOneSession(session, current.id);
    }
    first = { ...first, session };
    const second = retryDayOneAttempt(first);
    expect(second.session).toMatchObject({
      phase: 'practice', currentIndex: 0, attempts: [], solvedExerciseIds: [],
      hintCounts: {}, transcriptExerciseIds: [], revealedExerciseIds: [],
    });
    expect(second.history).toHaveLength(1);
    expect(second.history[0]).toEqual(getDayOneAttemptResult(first));
    expect(getDayOneAttemptResult(second)).toBeNull();
  });

  test('No suma respuestas de distintos intentos y preserva sus resultados separados', () => {
    const first = finish(createDayOneAttempt(), 11);
    const second = finish(retryDayOneAttempt(first), 11);
    expect(getDayOneAttemptResult(second)).toMatchObject({ independentAnswers: 11, reachedTarget: false });
    const third = retryDayOneAttempt(second);
    expect(third.history.map(r => r.independentAnswers)).toEqual([11, 11]);
    expect(third.history.every(r => !r.reachedTarget)).toBe(true);
  });

  test('Rechaza usar el refuerzo voluntario como intento, incluso si tiene 15 preguntas', () => {
    const original = finish(createDayOneAttempt(), 0);
    let reinforcement = createDayOneReinforcement(original.session)!;
    expect(reinforcement.exercises).toHaveLength(15);
    while (reinforcement.phase !== 'completed') {
      const exercise = reinforcement.exercises[reinforcement.currentIndex];
      reinforcement = submitDayOneAnswer(reinforcement, exercise.id, exercise.correctAnswer);
      reinforcement = advancePracticeSession(reinforcement, exercise.id);
    }
    expect(getPracticeSummary(reinforcement)?.independentAnswers).toBe(15);
    const voluntary = { ...original, session: reinforcement };
    expect(getDayOneAttemptResult(voluntary)).toBeNull();
    expect(retryDayOneAttempt(voluntary)).toBe(voluntary);
    expect(getDayOneAttemptResult(original)?.independentAnswers).toBe(0);
    expect(original.history).toEqual([]);
  });

  test('Un reintento completo admite evaluación y refuerzo con el contenido del banco activo', () => {
    const retry = retryDayOneAttempt(finish(createDayOneAttempt(), 0));
    const completed = finish(retry, 12);
    expect(getDayOneAttemptResult(completed)).toMatchObject({ bank: 'A', independentAnswers: 12, reachedTarget: true });
    const reinforcement = createDayOneReinforcement(completed.session)!;
    expect(reinforcement.exercises).toHaveLength(3);
    for (const exercise of reinforcement.exercises) {
      const content = getDayOneBankExercises(completed.bank).find(e => e.id === exercise.id);
      expect(content?.hints).toHaveLength(3);
      expect(content?.completedSentence).toBeTruthy();
    }
  });

  test('No repite el banco al renderizar o responder y valida el número de intento', () => {
    const attempt = createDayOneAttempt();
    const order = attempt.session.exercises;
    const current = order[0];
    const answered = { ...attempt, session: submitDayOneAnswer(attempt.session, current.id, current.correctAnswer) };
    expect(answered.session.exercises).toBe(order);
    expect(answered.bank).toBe(attempt.bank);
    for (const invalid of [0, -1, 1.5, NaN, Infinity]) expect(() => getDayOneBank(invalid)).toThrow();
  });
});
