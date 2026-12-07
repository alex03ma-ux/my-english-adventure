import { describe, expect, test } from 'vitest';
import { DAY_ONE_ALTERNATIVE_BANKS } from './day-one-alternative-banks';
import { DAY_ONE_EXERCISES, DAY_ONE_LESSON, getDayOneFeedback } from './day-one-content';
import { evaluateExercise, validatePracticeExercise } from './exercise-evaluation';
import { advanceDayOneSession, createDayOneSession, getDayOneSummary, submitDayOneAnswer } from './day-one-session';

const verbs = ['go', 'eat', 'work', 'buy', 'drive'];
const expectedWritten = {
  A: [
    ['I go to the library every week.', 'Voy a la biblioteca todas las semanas.'],
    ['I did not eat rice yesterday.', 'No comí arroz ayer.'],
    ['I will work in a shop tomorrow.', 'Trabajaré en una tienda mañana.'],
    ['I do not buy sweets every week.', 'No compro dulces todas las semanas.'],
    ['I drove to the beach yesterday.', 'Conduje hasta la playa ayer.'],
  ],
  B: [
    ['I do not go to the cinema every week.', 'No voy al cine todas las semanas.'],
    ['I ate an orange yesterday.', 'Comí una naranja ayer.'],
    ['I will not work on Saturday.', 'No trabajaré el sábado.'],
    ['I buy eggs every week.', 'Compro huevos todas las semanas.'],
    ['I did not drive to school yesterday.', 'No conduje a la escuela ayer.'],
  ],
  C: [
    ['I go to the market every week.', 'Voy al mercado todas las semanas.'],
    ['I did not eat cheese yesterday.', 'No comí queso ayer.'],
    ['I will work at the library tomorrow.', 'Trabajaré en la biblioteca mañana.'],
    ['I do not buy juice every week.', 'No compro jugo todas las semanas.'],
    ['I drove to the hotel yesterday.', 'Conduje hasta el hotel ayer.'],
  ],
};

describe.each(['A', 'B', 'C'] as const)('Banco alternativo %s', bank => {
  const exercises = DAY_ONE_ALTERNATIVE_BANKS[bank];

  test('Contiene 15 preguntas, cinco por modalidad y una por tiempo y verbo', () => {
    expect(exercises).toHaveLength(15);
    expect(new Set(exercises.map(e => e.verbId))).toEqual(new Set(verbs));
    for (const type of ['multiple-choice', 'translation', 'listening']) {
      expect(exercises.filter(e => e.type === type)).toHaveLength(5);
    }
    for (const verb of verbs) {
      const questions = exercises.filter(e => e.verbId === verb);
      expect(questions.map(e => e.tense).sort()).toEqual(['future', 'past', 'present']);
      expect(new Set(questions.map(e => e.type)).size).toBe(3);
    }
  });

  test('Escritura conserva traducciones verificadas y usa el corrector actual', () => {
    const written = exercises.filter(e => e.type === 'translation');
    expect(written.map(e => [e.completedSentence, e.spanishSentence])).toEqual(expectedWritten[bank]);
    for (const exercise of written) {
      expect(exercise.question).toBe(exercise.spanishSentence);
      expect(exercise.options).toBeUndefined();
      expect(exercise.correctAnswer).toBe(exercise.completedSentence);
      expect(evaluateExercise(exercise, ` ${exercise.correctAnswer.toUpperCase().replace(/\.$/, '')} `).isCorrect).toBe(true);
      expect(evaluateExercise(exercise, exercise.verbPhrase).isCorrect).toBe(false);
      if (exercise.verbPhrase.includes('not')) {
        expect(evaluateExercise(exercise, exercise.correctAnswer.replace(' not', '')).isCorrect).toBe(false);
      }
    }
  });

  test('Selección y escucha tienen tres opciones distintas y una respuesta correcta', () => {
    for (const exercise of exercises) {
      expect(() => validatePracticeExercise(exercise)).not.toThrow();
      if (!exercise.options) continue;
      expect(exercise.options).toHaveLength(3);
      expect(new Set(exercise.options.map(o => o.text)).size).toBe(3);
      expect(exercise.options.filter(o => evaluateExercise(exercise, o.id).isCorrect)).toHaveLength(1);
      if (exercise.type === 'multiple-choice') {
        expect(exercise.question.replace('___', exercise.options.find(o => o.id === exercise.correctAnswer)!.text))
          .toBe(exercise.completedSentence);
      } else {
        expect(exercise.question).toBe('Escucha y elige la oración con el mismo significado.');
        const text = exercise.options.find(o => o.id === exercise.correctAnswer)!.text;
        const [time, clause] = text.replace(/\.$/, '').split(', ');
        expect(`${clause} ${time.toLowerCase()}.`.toLowerCase()).toBe(exercise.completedSentence.toLowerCase());
        expect(text).not.toBe(exercise.completedSentence);
        expect(exercise.options.every(o => o.text.endsWith('.'))).toBe(true);
      }
    }
  });

  test('Tres pistas progresivas conservan todas las palabras sin revelar antes la oración', () => {
    for (const exercise of exercises) {
      expect(exercise.hints).toHaveLength(3);
      expect(exercise.hints[0]).toContain(`= ${exercise.verbId}.`);
      expect(exercise.hints[0]).not.toContain(exercise.completedSentence);
      expect(exercise.hints[1]).not.toContain(exercise.completedSentence);
      const words = exercise.completedSentence.replace(/\.$/, '').split(' ');
      const mixed = exercise.hints[2].split(': ')[1].split(' · ');
      expect([...mixed].sort()).toEqual([...words].sort());
      expect(mixed).not.toEqual(words);
      if (exercise.verbPhrase.includes('not')) expect(exercise.hints[1]).toContain('not');
    }
  });

  test('Preserva sujetos variados, afirmaciones, negaciones y gramática de cada tiempo', () => {
    const past: Record<string, string> = { go: 'went', eat: 'ate', work: 'worked', buy: 'bought', drive: 'drove' };
    const third: Record<string, string> = { go: 'goes', eat: 'eats', work: 'works', buy: 'buys', drive: 'drives' };
    expect(new Set(exercises.map(e => e.completedSentence.split(' ')[0])).size).toBeGreaterThanOrEqual(4);
    for (const tense of ['present', 'past', 'future']) {
      const questions = exercises.filter(e => e.tense === tense);
      expect(questions.some(e => e.verbPhrase.includes('not'))).toBe(true);
      expect(questions.some(e => !e.verbPhrase.includes('not'))).toBe(true);
    }
    for (const exercise of exercises) {
      const negative = exercise.verbPhrase.includes('not');
      const thirdPerson = /^(He|She) /.test(exercise.completedSentence);
      const expected = exercise.tense === 'future' ? `will${negative ? ' not' : ''} ${exercise.verbId}`
        : exercise.tense === 'past' ? negative ? `did not ${exercise.verbId}` : past[exercise.verbId]
        : negative ? `${thirdPerson ? 'does' : 'do'} not ${exercise.verbId}`
        : thirdPerson ? third[exercise.verbId] : exercise.verbId;
      expect(exercise.verbPhrase).toBe(expected);
      const feedback = getDayOneFeedback(exercise, true);
      if (!feedback.correct) throw new Error('Falta retroalimentación');
      expect(feedback.before + feedback.answer + feedback.after).toBe(exercise.completedSentence);
      expect(feedback.spanish).toBe(exercise.spanishSentence);
    }
  });

  test('Completa la sesión con el motor existente sin duplicar aciertos y sin alterar contenido', () => {
    const before = JSON.stringify(exercises);
    let session = createDayOneSession(`day-one-bank-${bank}`, exercises, () => 0.3);
    expect(new Set(session.exercises.map(e => e.id))).toEqual(new Set(exercises.map(e => e.id)));
    for (const exercise of session.exercises) {
      expect(advanceDayOneSession(session, exercise.id)).toBe(session);
      const wrong = exercise.options?.find(o => o.id !== exercise.correctAnswer)?.id ?? 'incorrect';
      session = submitDayOneAnswer(session, exercise.id, wrong);
      expect(advanceDayOneSession(session, exercise.id)).toBe(session);
      session = submitDayOneAnswer(session, exercise.id, exercise.correctAnswer);
      expect(submitDayOneAnswer(session, exercise.id, exercise.correctAnswer)).toBe(session);
      session = advanceDayOneSession(session, exercise.id);
    }
    expect(getDayOneSummary(session)).toMatchObject({ totalQuestions: 15, correctAnswers: 15, totalAttempts: 30, incorrectAttempts: 15 });
    expect(JSON.stringify(exercises)).toBe(before);
  });
});

test('Los cuatro bancos no repiten oraciones objetivo ni identificadores', () => {
  const all = [...DAY_ONE_EXERCISES, ...Object.values(DAY_ONE_ALTERNATIVE_BANKS).flat()];
  expect(all).toHaveLength(60);
  expect(new Set(all.map(e => e.id)).size).toBe(60);
  const normalized = all.map(e => e.completedSentence.toLowerCase().replace(/\.$/, ''));
  expect(new Set(normalized).size).toBe(60);
  const originalExamples = new Set(DAY_ONE_LESSON.verbs.flatMap(v => v.examples.map(e => e.english.toLowerCase())));
  for (const exercise of Object.values(DAY_ONE_ALTERNATIVE_BANKS).flat()) {
    expect(originalExamples.has(exercise.completedSentence.toLowerCase())).toBe(false);
  }
});
