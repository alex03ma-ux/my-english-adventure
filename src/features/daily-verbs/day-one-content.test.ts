import { describe, expect, test } from 'vitest';
import { DAY_ONE_EXERCISES, DAY_ONE_LESSON, getDayOneFeedback } from './day-one-content';
import { advanceDayOneSession, createDayOneSession, getDayOneSummary, submitDayOneAnswer } from './day-one-session';
import { evaluateExercise } from './exercise-evaluation';

describe('Contenido aprobado del Día 1', () => {
  test('Contiene los cinco verbos aprobados y tres tiempos completos por verbo', () => {
    expect(DAY_ONE_LESSON.verbs.map(v => [v.id, v.translation])).toEqual([
      ['go', 'ir'], ['eat', 'comer'], ['work', 'trabajar'], ['buy', 'comprar'], ['drive', 'conducir'],
    ]);
    for (const verb of DAY_ONE_LESSON.verbs) {
      expect(verb.forms.map(form => form.tense)).toEqual(['present', 'past', 'future']);
      expect(verb.examples.map(example => example.tense)).toEqual(['present', 'past', 'future']);
      expect(verb.examples.every(example => example.english.trim() && example.spanish.trim())).toBe(true);
    }
  });
  test('Conserva literalmente los quince ejemplos y traducciones aprobados', () => {
    expect(DAY_ONE_LESSON.verbs.flatMap(v => v.examples.map(e => [e.english, e.spanish]))).toEqual([
      ['I go to school every day.', 'Voy a la escuela todos los días.'],
      ['I went to the park yesterday.', 'Fui al parque ayer.'],
      ['I will go to the shop tomorrow.', 'Iré a la tienda mañana.'],
      ['I eat bread for breakfast.', 'Como pan en el desayuno.'],
      ['I ate rice yesterday.', 'Comí arroz ayer.'],
      ['I will eat an apple tomorrow.', 'Comeré una manzana mañana.'],
      ['I work in a shop.', 'Trabajo en una tienda.'],
      ['I worked at home yesterday.', 'Trabajé en casa ayer.'],
      ['I will work tomorrow.', 'Trabajaré mañana.'],
      ['I buy fruit every week.', 'Compro fruta todas las semanas.'],
      ['I bought a book yesterday.', 'Compré un libro ayer.'],
      ['I will buy milk tomorrow.', 'Compraré leche mañana.'],
      ['I drive a small car.', 'Conduzco un automóvil pequeño.'],
      ['I drove to the shop yesterday.', 'Conduje hasta la tienda ayer.'],
      ['I will drive to the park tomorrow.', 'Conduciré hasta el parque mañana.'],
    ]);
  });
  test('Tiene exactamente quince preguntas únicas y tres por verbo, una por tiempo', () => {
    expect(DAY_ONE_EXERCISES).toHaveLength(15);
    expect(new Set(DAY_ONE_EXERCISES.map(e => e.id)).size).toBe(15);
    expect(new Set(DAY_ONE_EXERCISES.map(e => e.question)).size).toBe(15);
    for (const verb of DAY_ONE_LESSON.verbs) {
      expect(DAY_ONE_EXERCISES.filter(e => e.verbId === verb.id).map(e => e.tense))
        .toEqual(['present', 'past', 'future']);
    }
  });
  test('Hay cinco preguntas por modalidad con la distribución aprobada', () => {
    expect(DAY_ONE_EXERCISES.filter(e => e.type === 'multiple-choice')).toHaveLength(5);
    expect(DAY_ONE_EXERCISES.filter(e => e.type === 'fill-in-the-blank')).toHaveLength(5);
    expect(DAY_ONE_EXERCISES.filter(e => e.type === 'listening')).toHaveLength(5);
    expect(DAY_ONE_EXERCISES.filter(e => e.type === 'listening').map(e => [e.verbId, e.tense]))
      .toEqual([['go', 'past'], ['eat', 'future'], ['work', 'present'], ['buy', 'future'], ['drive', 'future']]);
    expect(DAY_ONE_EXERCISES.filter(e => e.type === 'fill-in-the-blank').map(e => [e.verbId, e.tense]))
      .toEqual([['go', 'present'], ['eat', 'past'], ['work', 'future'], ['buy', 'present'], ['drive', 'past']]);
  });
  test('Cada pregunta tiene una respuesta válida, sin opciones en escritura', () => {
    for (const exercise of DAY_ONE_EXERCISES) {
      if (exercise.type !== 'fill-in-the-blank') {
        expect(exercise.options).toHaveLength(3);
        expect(new Set(exercise.options!.map(o => o.text)).size).toBe(3);
        expect(exercise.options!.filter(o => evaluateExercise(exercise, o.id).isCorrect)).toHaveLength(1);
      } else {
        expect(exercise.options).toBeUndefined();
        expect(evaluateExercise(exercise, exercise.correctAnswer).isCorrect).toBe(true);
      }
      expect(exercise.explanation).toBeTruthy();
    }
  });
  test('El contenido real completa una sesión con errores sin saltos ni aciertos duplicados', () => {
    let session = createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES);
    for (const exercise of session.exercises) {
      expect(advanceDayOneSession(session, exercise.id)).toBe(session);
      const wrong = exercise.type !== 'fill-in-the-blank'
        ? exercise.options!.find(o => o.id !== exercise.correctAnswer)!.id : 'incorrect';
      if (exercise.type === 'fill-in-the-blank') {
        expect(submitDayOneAnswer(session, exercise.id, '   ')).toBe(session);
      }
      session = submitDayOneAnswer(session, exercise.id, wrong);
      expect(advanceDayOneSession(session, exercise.id)).toBe(session);
      session = submitDayOneAnswer(session, exercise.id, exercise.type === 'fill-in-the-blank'
        ? ` ${exercise.correctAnswer.toUpperCase()} ` : exercise.correctAnswer);
      expect(submitDayOneAnswer(session, exercise.id, exercise.correctAnswer)).toBe(session);
      expect(getDayOneSummary(session)).toBeNull();
      session = advanceDayOneSession(session, exercise.id);
    }
    expect(getDayOneSummary(session)).toMatchObject({
      totalQuestions: 15, correctAnswers: 15, totalAttempts: 30,
      incorrectAttempts: 15, firstTryCorrectAnswers: 0,
    });
  });
  test('Cada oración completa conserva su traducción correcta al mezclar', () => {
    const expected = [
      ['I go to the park every week.', 'Voy al parque todas las semanas.'],
      ['I went to school yesterday.', 'Fui a la escuela ayer.'],
      ['I will go to the park tomorrow.', 'Iré al parque mañana.'],
      ['I eat fruit every day.', 'Como fruta todos los días.'],
      ['I ate bread yesterday.', 'Comí pan ayer.'],
      ['I will eat rice tomorrow.', 'Comeré arroz mañana.'],
      ['I work at home every day.', 'Trabajo en casa todos los días.'],
      ['I worked in a shop yesterday.', 'Trabajé en una tienda ayer.'],
      ['I will work at home tomorrow.', 'Trabajaré en casa mañana.'],
      ['I buy milk every week.', 'Compro leche todas las semanas.'],
      ['I bought fruit yesterday.', 'Compré fruta ayer.'],
      ['I will buy a book tomorrow.', 'Compraré un libro mañana.'],
      ['I drive to work every day.', 'Conduzco al trabajo todos los días.'],
      ['I drove to the park yesterday.', 'Conduje hasta el parque ayer.'],
      ['I will drive to the shop tomorrow.', 'Conduciré hasta la tienda mañana.'],
    ];
    expect(DAY_ONE_EXERCISES.map(e => [e.completedSentence, e.spanishSentence])).toEqual(expected);
    const session = createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES);
    for (const exercise of session.exercises) {
      const content = DAY_ONE_EXERCISES.find(e => e.id === exercise.id)!;
      const feedback = getDayOneFeedback(content, true);
      expect(feedback.correct).toBe(true);
      if (feedback.correct) {
        expect([feedback.english, feedback.spanish]).toEqual(expected[DAY_ONE_EXERCISES.indexOf(content)]);
        expect(feedback.before + feedback.answer + feedback.after).toBe(content.completedSentence);
      }
      expect(getDayOneFeedback(content, false)).toEqual({ correct: false, message: 'Todavía no. Inténtalo nuevamente.' });
      if (content.type !== 'fill-in-the-blank') {
        expect(content.options!.filter(o => evaluateExercise(exercise, o.id).isCorrect)).toHaveLength(1);
      } else {
        expect(exercise.options).toBeUndefined();
        expect(evaluateExercise(exercise, content.correctAnswer).isCorrect).toBe(true);
      }
    }
  });
  test('La mezcla conserva un presente, pasado y futuro por verbo y no fija su secuencia', () => {
    const session = createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES, () => 0);
    const mixed = session.exercises.map(e => DAY_ONE_EXERCISES.find(original => original.id === e.id)!);
    for (const verb of DAY_ONE_LESSON.verbs) {
      const times = mixed.filter(e => e.verbId === verb.id).map(e => e.tense);
      expect([...times].sort()).toEqual(['future', 'past', 'present']);
      expect(times).not.toEqual(['present', 'past', 'future']);
    }
  });
  test('Escucha conserva oración e ID, y una única traducción española correcta tras mezclar', () => {
    const session = createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES, () => 0.3);
    for (const type of ['listening', 'multiple-choice', 'fill-in-the-blank']) {
      expect(session.exercises.filter(e => e.type === type)).toHaveLength(5);
    }
    for (const exercise of session.exercises.filter(e => e.type === 'listening')) {
      const original = DAY_ONE_EXERCISES.find(e => e.id === exercise.id)!;
      expect(exercise.question).toBe(original.question);
      const correct = exercise.options!.find(o => o.id === exercise.correctAnswer)!;
      expect(correct.text).toBe(original.spanishSentence);
      expect(exercise.options!.map(o => o.text).sort()).toEqual(original.options!.map(o => o.text).sort());
      expect(exercise.options!.every(o => !o.text.startsWith('I '))).toBe(true);
      const feedback = getDayOneFeedback(original, true);
      expect(feedback.correct).toBe(true);
      if (feedback.correct) {
        expect(feedback.before + feedback.answer + feedback.after).toBe(original.completedSentence);
        expect(feedback.spanish).toBe(correct.text);
      }
    }
  });
});
