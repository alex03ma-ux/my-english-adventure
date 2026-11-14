import { selectNewDailyVerbs } from './daily-assignment';
import type { DailyVerb, DailyVerbLesson, VerbTense } from './types';
import type { DailyVerbExercise } from './exercise.types';

export const TENSE_LABELS: Record<VerbTense, string> = {
  present: 'Presente', past: 'Pasado', future: 'Futuro',
};
const tenses: VerbTense[] = ['present', 'past', 'future'];

// Examples approved by the user. Keep their wording and translations intact.
const approved = [
  {
    id: 'go', translation: 'ir', forms: ['I go', 'I went', 'I will go'],
    examples: [
      ['I go to school every day.', 'Voy a la escuela todos los días.'],
      ['I went to the park yesterday.', 'Fui al parque ayer.'],
      ['I will go to the shop tomorrow.', 'Iré a la tienda mañana.'],
    ],
    questions: ['I ___ to the park every week.', 'I ___ to school yesterday.', 'I ___ to the park tomorrow.'],
    questionTranslations: ['Voy al parque todas las semanas.', 'Fui a la escuela ayer.', 'Iré al parque mañana.'],
    answers: ['go', 'went', 'will go'],
  },
  {
    id: 'eat', translation: 'comer', forms: ['I eat', 'I ate', 'I will eat'],
    examples: [
      ['I eat bread for breakfast.', 'Como pan en el desayuno.'],
      ['I ate rice yesterday.', 'Comí arroz ayer.'],
      ['I will eat an apple tomorrow.', 'Comeré una manzana mañana.'],
    ],
    questions: ['I ___ fruit every day.', 'I ___ bread yesterday.', 'I ___ rice tomorrow.'],
    questionTranslations: ['Como fruta todos los días.', 'Comí pan ayer.', 'Comeré arroz mañana.'],
    answers: ['eat', 'ate', 'will eat'],
  },
  {
    id: 'work', translation: 'trabajar', forms: ['I work', 'I worked', 'I will work'],
    examples: [
      ['I work in a shop.', 'Trabajo en una tienda.'],
      ['I worked at home yesterday.', 'Trabajé en casa ayer.'],
      ['I will work tomorrow.', 'Trabajaré mañana.'],
    ],
    questions: ['I ___ at home every day.', 'I ___ in a shop yesterday.', 'I ___ at home tomorrow.'],
    questionTranslations: ['Trabajo en casa todos los días.', 'Trabajé en una tienda ayer.', 'Trabajaré en casa mañana.'],
    answers: ['work', 'worked', 'will work'],
  },
  {
    id: 'buy', translation: 'comprar', forms: ['I buy', 'I bought', 'I will buy'],
    examples: [
      ['I buy fruit every week.', 'Compro fruta todas las semanas.'],
      ['I bought a book yesterday.', 'Compré un libro ayer.'],
      ['I will buy milk tomorrow.', 'Compraré leche mañana.'],
    ],
    questions: ['I ___ milk every week.', 'I ___ fruit yesterday.', 'I ___ a book tomorrow.'],
    questionTranslations: ['Compro leche todas las semanas.', 'Compré fruta ayer.', 'Compraré un libro mañana.'],
    answers: ['buy', 'bought', 'will buy'],
  },
  {
    id: 'drive', translation: 'conducir', forms: ['I drive', 'I drove', 'I will drive'],
    examples: [
      ['I drive a small car.', 'Conduzco un automóvil pequeño.'],
      ['I drove to the shop yesterday.', 'Conduje hasta la tienda ayer.'],
      ['I will drive to the park tomorrow.', 'Conduciré hasta el parque mañana.'],
    ],
    questions: ['I ___ to work every day.', 'I ___ to the park yesterday.', 'I ___ to the shop tomorrow.'],
    questionTranslations: ['Conduzco al trabajo todos los días.', 'Conduje hasta el parque ayer.', 'Conduciré hasta la tienda mañana.'],
    answers: ['drive', 'drove', 'will drive'],
  },
];

const selectedIds = selectNewDailyVerbs(approved.map(verb => verb.id), []);
export const DAY_ONE_LESSON: DailyVerbLesson = {
  id: 'day-one-local', dayNumber: 1,
  verbs: selectedIds.map(id => {
    const verb = approved.find(item => item.id === id)!;
    return {
      id, baseForm: id, translation: verb.translation,
      forms: tenses.map((tense, i) => ({ tense, text: verb.forms[i] })),
      examples: tenses.map((tense, i) => ({
        id: `${id}-${tense}`, tense,
        english: verb.examples[i][0], spanish: verb.examples[i][1],
      })),
    } satisfies DailyVerb;
  }),
};

export interface DayOneExercise extends DailyVerbExercise {
  tense: VerbTense;
  completedSentence: string;
  spanishSentence: string;
}

export function getDayOneFeedback(exercise: DayOneExercise, isCorrect: boolean) {
  if (!isCorrect) return { correct: false, message: 'Todavía no. Inténtalo nuevamente.' } as const;
  const [before, after] = exercise.question.split('___');
  const answer = exercise.completedSentence.slice(before.length, exercise.completedSentence.length - after.length);
  return {
    correct: true, message: '¡Correcto! Puedes continuar.',
    english: exercise.completedSentence, spanish: exercise.spanishSentence,
    before, answer, after,
  } as const;
}

// One written question per verb, covering all three tenses across the lesson.
const writtenTenses: Record<string, VerbTense> = {
  go: 'present', eat: 'past', work: 'future', buy: 'present', drive: 'past',
};

const listeningTenses: Record<string, VerbTense> = {
  go: 'past', eat: 'future', work: 'present', buy: 'future', drive: 'future',
};
// Same action and similar structures: no English or tense hints in the options.
const listeningMeanings: Record<string, string[]> = {
  go: ['Voy a la escuela todos los días.', 'Fui a la escuela ayer.', 'Iré a la escuela mañana.'],
  eat: ['Como arroz todos los días.', 'Comí arroz ayer.', 'Comeré arroz mañana.'],
  work: ['Trabajo en casa todos los días.', 'Trabajé en casa ayer.', 'Trabajaré en casa mañana.'],
  buy: ['Compro un libro cada semana.', 'Compré un libro ayer.', 'Compraré un libro mañana.'],
  drive: ['Conduzco hasta la tienda cada día.', 'Conduje hasta la tienda ayer.', 'Conduciré hasta la tienda mañana.'],
};

export const DAY_ONE_EXERCISES: DayOneExercise[] = selectedIds.flatMap(id => {
  const verb = approved.find(item => item.id === id)!;
  return tenses.map((tense, i) => ({
    id: `${id}-${tense}-question`, verbId: id, tense,
    type: writtenTenses[id] === tense ? 'fill-in-the-blank' as const :
      listeningTenses[id] === tense ? 'listening' as const : 'multiple-choice' as const,
    question: verb.questions[i],
    completedSentence: verb.questions[i].replace('___', verb.answers[i]),
    spanishSentence: verb.questionTranslations[i],
    ...(writtenTenses[id] === tense ? {} : {
      options: (listeningTenses[id] === tense ? listeningMeanings[id] : verb.answers)
        .map((text, j) => ({ id: `${id}-option-${j}`, text })),
    }),
    correctAnswer: writtenTenses[id] === tense ? verb.answers[i] : `${id}-option-${i}`,
    explanation: `${TENSE_LABELS[tense]}: ${verb.forms[i]}. ` + (
      tense === 'present' ? 'Con I usamos la forma base para una rutina.' :
      tense === 'past' ? 'Yesterday significa ayer: usamos la forma de pasado.' :
      'Tomorrow significa mañana: usamos will seguido de la forma base.'
    ),
  }));
});
