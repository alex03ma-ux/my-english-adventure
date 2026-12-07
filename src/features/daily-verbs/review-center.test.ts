import { describe, expect, test } from 'vitest';
import { createTemporaryReviewCenter } from './review-center';
import { createDayOneAttempt, getDayOneAttemptResult, retryDayOneAttempt, type DayOneAttempt } from './day-one-attempts';
import {
  advanceDayOneSession, advancePracticeSession, getPracticeSummary, requestDayOneHint,
  revealDayOneAnswer, revealListeningTranscript, submitDayOneAnswer,
} from './day-one-session';
import { createDayOneReinforcement, selectDayOneDifficulties } from './day-one-reinforcement';

function finish(attempt: DayOneAttempt, help = true): DayOneAttempt {
  let session = attempt.session;
  while (session.phase !== 'completed') {
    const question = session.exercises[session.currentIndex];
    if (help) session = requestDayOneHint(session, question.id);
    session = submitDayOneAnswer(session, question.id, question.correctAnswer);
    session = advanceDayOneSession(session, question.id);
  }
  return { ...attempt, session };
}

describe('Centro de repaso temporal separado de las evaluaciones', () => {
  test('Inicia vacío y no inventa resultados ni acepta evaluaciones incompletas', () => {
    const center = createTemporaryReviewCenter();
    expect(center.getSnapshot()).toBeNull();
    expect(center.publish(createDayOneAttempt())).toBe(false);
    expect(center.getSnapshot()).toBeNull();
  });

  test('Conserva una copia estable de la última evaluación aunque se inicie un reintento', () => {
    const center = createTemporaryReviewCenter();
    const completed = finish(createDayOneAttempt());
    expect(center.publish(completed)).toBe(true);
    const snapshot = center.getSnapshot()!;
    expect(snapshot.session).not.toBe(completed.session);
    expect(snapshot.session).toEqual(completed.session);
    expect(center.getSnapshot()).toBe(snapshot);
    expect(center.publish(completed)).toBe(false);
    expect(center.publish(retryDayOneAttempt(completed))).toBe(false);
    expect(center.getSnapshot()).toBe(snapshot);
    const next = finish(retryDayOneAttempt(completed));
    expect(center.publish(next)).toBe(true);
    expect(center.getSnapshot()).toMatchObject({ attemptNumber: 2, bank: 'A' });
    expect(center.getSnapshot()?.session).toEqual(next.session);
  });

  test('Notifica nuevas evaluaciones y permite cancelar la suscripción', () => {
    const center = createTemporaryReviewCenter();
    let calls = 0;
    const unsubscribe = center.subscribe(() => { calls++; });
    const first = finish(createDayOneAttempt());
    center.publish(first);
    center.publish(first);
    expect(calls).toBe(1);
    unsubscribe();
    center.publish(finish(retryDayOneAttempt(first)));
    expect(calls).toBe(1);
  });

  test('La práctica voluntaria no reemplaza resultados ni altera la clasificación del intento', () => {
    const center = createTemporaryReviewCenter();
    const completed = finish(createDayOneAttempt());
    const officialResult = getDayOneAttemptResult(completed);
    center.publish(completed);
    const snapshot = center.getSnapshot()!;
    let review = createDayOneReinforcement(snapshot.session)!;
    while (review.phase !== 'completed') {
      const exercise = review.exercises[review.currentIndex];
      review = submitDayOneAnswer(review, exercise.id, exercise.correctAnswer);
      review = advancePracticeSession(review, exercise.id);
    }
    expect(getPracticeSummary(review)?.independentAnswers).toBe(15);
    expect(center.publish({ ...completed, session: review })).toBe(false);
    expect(center.getSnapshot()).toBe(snapshot);
    expect(getDayOneAttemptResult(completed)).toEqual(officialResult);
    expect(snapshot.session.hintCounts).toEqual(completed.session.hintCounts);
  });

  test('El Centro sigue sin dificultades cuando la evaluación no registra errores ni ayudas', () => {
    const center = createTemporaryReviewCenter();
    center.publish(finish(createDayOneAttempt(), false));
    expect(selectDayOneDifficulties(center.getSnapshot()!.session)).toEqual([]);
    expect(createDayOneReinforcement(center.getSnapshot()!.session)).toBeNull();
  });

  test('Aísla las modificaciones del objeto original y no conserva datos en una instancia nueva', () => {
    const center = createTemporaryReviewCenter();
    const attempt = finish(createDayOneAttempt());
    center.publish(attempt);
    const snapshot = center.getSnapshot()!;
    attempt.session = createDayOneAttempt().session;
    expect(snapshot.session.phase).toBe('completed');
    expect(Object.isFrozen(snapshot.session.hintCounts)).toBe(true);
    expect(Object.isFrozen(snapshot.session.exercises[0].options)).toBe(true);
    expect(createTemporaryReviewCenter().getSnapshot()).toBeNull();
  });

  test('El repaso de un banco alternativo conserva contenido, audio, pistas y tiempos reales', () => {
    const center = createTemporaryReviewCenter();
    const failed = finish(createDayOneAttempt());
    const alternative = finish(retryDayOneAttempt(failed));
    center.publish(alternative);
    const review = createDayOneReinforcement(center.getSnapshot()!.session)!;
    expect(review.exercises.every(e => e.id.startsWith('day-one-a-'))).toBe(true);
    expect(review.exercises).toHaveLength(15);
    expect(review.attempts).toEqual([]);
    expect(review.hintCounts).toEqual({});
    for (const question of review.exercises) {
      expect(question).toEqual(alternative.session.exercises.find(e => e.id === question.id));
    }
  });

  test('Conserva transcripción y solución como dificultades sin cambiar el intento', () => {
    const center = createTemporaryReviewCenter();
    let attempt = createDayOneAttempt();
    let session = attempt.session;
    while (session.phase !== 'completed') {
      const exercise = session.exercises[session.currentIndex];
      if (exercise.type === 'listening') session = revealListeningTranscript(session, exercise.id);
      if (exercise.type === 'translation') {
        for (let i = 0; i < 3; i++) session = requestDayOneHint(session, exercise.id);
        session = revealDayOneAnswer(session, exercise.id);
      } else session = submitDayOneAnswer(session, exercise.id, exercise.correctAnswer);
      session = advanceDayOneSession(session, exercise.id);
    }
    attempt = { ...attempt, session };
    center.publish(attempt);
    const review = createDayOneReinforcement(center.getSnapshot()!.session)!;
    expect(review.exercises).toHaveLength(10);
    expect(review.exercises.every(e => ['listening', 'translation'].includes(e.type))).toBe(true);
    expect(getDayOneAttemptResult(attempt)?.independentAnswers).toBe(5);
  });
});
