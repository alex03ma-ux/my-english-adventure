import { describe, expect, test } from 'vitest';
import { DAY_ONE_EXERCISES, DAY_ONE_LESSON } from './day-one-content';
import {
  advanceDayOneSession, advancePracticeSession, createDayOneSession, getDayOneSummary,
  getPracticeSummary, requestDayOneHint, revealDayOneAnswer, revealListeningTranscript, submitDayOneAnswer,
} from './day-one-session';
import { createDayOneReinforcement, selectDayOneDifficulties } from './day-one-reinforcement';

function completed() {
  let session = createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES);
  for (let i = 0; i < 15; i++) {
    const exercise = session.exercises[session.currentIndex];
    session = submitDayOneAnswer(session, exercise.id, exercise.correctAnswer);
    session = advanceDayOneSession(session, exercise.id);
  }
  return session;
}

describe('Refuerzo inmediato local del Día 1', () => {
  test('No inventa dificultades sin resultados completos o sin errores ni ayudas', () => {
    const initial = createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES);
    expect(createDayOneReinforcement(initial)).toBeNull();
    expect(selectDayOneDifficulties(completed())).toEqual([]);
  });

  test('Identifica por pregunta errores, pistas, transcripción y soluciones sin incluir otros tiempos', () => {
    const source = completed();
    const [a, b, c, d] = DAY_ONE_EXERCISES;
    const listening = DAY_ONE_EXERCISES.find(e => e.type === 'listening' && ![a.id, b.id, c.id, d.id].includes(e.id))!;
    const result = { ...source,
      attempts: [...source.attempts, { exerciseId: a.id, studentAnswer: 'wrong', isCorrect: false, attemptedAt: '' }],
      hintCounts: { [b.id]: 1 }, transcriptExerciseIds: [listening.id],
      revealedExerciseIds: [d.id], solvedExerciseIds: source.solvedExerciseIds.filter(id => id !== d.id),
    };
    const selected = selectDayOneDifficulties(result);
    expect(new Set(selected.map(e => e.id))).toEqual(new Set([a.id, b.id, d.id, listening.id]));
    expect(selected[0].id).toBe(d.id);
    expect(selected).not.toContainEqual(c);
    for (const exercise of selected) expect(exercise).toEqual(source.exercises.find(e => e.id === exercise.id));
  });

  test('Prioriza errores y ayudas dentro de un mismo verbo sin duplicar preguntas', () => {
    const source = completed();
    const questions = source.exercises.filter(e => e.verbId === 'go');
    const result = { ...source, hintCounts: { [questions[0].id]: 2 },
      transcriptExerciseIds: [questions[1].id],
      attempts: [...source.attempts, { exerciseId: questions[2].id, studentAnswer: 'wrong', isCorrect: false, attemptedAt: '' }],
    };
    expect(selectDayOneDifficulties(result).map(e => e.id)).toEqual([questions[2].id, questions[0].id, questions[1].id]);
  });

  test('Reutiliza el corrector de escritura, bloquea avance y aciertos repetidos y conserva el original', () => {
    const source = completed();
    const question = DAY_ONE_EXERCISES.find(e => e.type === 'translation')!;
    const result = { ...source, hintCounts: { [question.id]: 1 } };
    const snapshot = JSON.stringify(result);
    let practice = createDayOneReinforcement(result)!;
    expect(getPracticeSummary(practice)).toBeNull();
    expect(advancePracticeSession(practice, question.id)).toBe(practice);
    expect(() => submitDayOneAnswer(practice, question.id, ' ')).toThrow();
    practice = submitDayOneAnswer(practice, question.id, 'wrong');
    expect(advancePracticeSession(practice, question.id)).toBe(practice);
    practice = submitDayOneAnswer(practice, question.id, question.correctAnswer);
    expect(submitDayOneAnswer(practice, question.id, question.correctAnswer)).toBe(practice);
    practice = advancePracticeSession(practice, question.id);
    expect(getPracticeSummary(practice)).toMatchObject({ totalQuestions: 1, correctAnswers: 1, totalAttempts: 2, incorrectAttempts: 1 });
    expect(getDayOneSummary(practice)).toBeNull();
    expect(JSON.stringify(result)).toBe(snapshot);
  });

  test('Mantiene pistas, solución y transcripción separadas del resultado original', () => {
    const source = completed();
    const exercise = DAY_ONE_EXERCISES.find(e => e.type === 'listening')!;
    const result = { ...source, transcriptExerciseIds: [exercise.id] };
    let practice = createDayOneReinforcement(result)!;
    practice = revealListeningTranscript(practice, exercise.id);
    for (let i = 0; i < 3; i++) practice = requestDayOneHint(practice, exercise.id);
    practice = revealDayOneAnswer(practice, exercise.id);
    expect(practice.phase).toBe('practice');
    practice = advancePracticeSession(practice, exercise.id);
    expect(getPracticeSummary(practice)).toMatchObject({ revealedAnswers: 1, correctAnswers: 0, totalAttempts: 0, totalHints: 3, readingAlternatives: 1 });
    expect(result.hintCounts).toEqual({});
    expect(result.revealedExerciseIds).toEqual([]);
  });

  test('Conserva opciones y respuestas y permite completar un refuerzo de varias preguntas', () => {
    const source = completed();
    const result = { ...source, hintCounts: Object.fromEntries(source.exercises.map(e => [e.id, 1])) };
    let practice = createDayOneReinforcement(result)!;
    const summary = getDayOneSummary(result);
    expect(practice.exercises).toHaveLength(15);
    for (let i = 0; i < 15; i++) {
      const exercise = practice.exercises[practice.currentIndex];
      expect(exercise).toEqual(result.exercises.find(e => e.id === exercise.id));
      practice = submitDayOneAnswer(practice, exercise.id, exercise.correctAnswer);
      practice = advancePracticeSession(practice, exercise.id);
    }
    expect(getPracticeSummary(practice)?.correctAnswers).toBe(15);
    expect(getDayOneSummary(result)).toEqual(summary);
    expect(createDayOneReinforcement(result)?.attempts).toEqual([]);
  });
});
