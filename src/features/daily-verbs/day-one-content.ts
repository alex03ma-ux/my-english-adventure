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
  verbPhrase: string;
  hints: readonly [string, string, string];
}

export function getDayOneFeedback(exercise: DayOneExercise, isCorrect: boolean) {
  if (!isCorrect) return { correct: false, message: 'Todavía no. Inténtalo nuevamente.' } as const;
  const verbStart = exercise.completedSentence.indexOf(exercise.verbPhrase);
  const before = exercise.completedSentence.slice(0, verbStart);
  const answer = exercise.verbPhrase;
  const after = exercise.completedSentence.slice(verbStart + answer.length);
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
// The matching meaning reorders the sentence instead of copying the audio.
// Distractors change a concrete place, object, action or time; one matches.
const listeningOptions: Record<string, string[]> = {
  go: ['Yesterday, I went to the park.', 'Yesterday, I went to school.', 'Tomorrow, I will go to school.'],
  eat: ['Tomorrow, I will buy rice.', 'Yesterday, I ate rice.', 'Tomorrow, I will eat rice.'],
  work: ['Every day, I work at home.', 'Every day, I work in a shop.', 'Yesterday, I worked at home.'],
  buy: ['Tomorrow, I will buy milk.', 'Yesterday, I bought a book.', 'Tomorrow, I will buy a book.'],
  drive: ['Tomorrow, I will drive to the park.', 'Yesterday, I drove to the shop.', 'Tomorrow, I will drive to the shop.'],
};

function buildHints(baseForm: string, translation: string, tense: VerbTense, sentence: string): readonly [string, string, string] {
  const vocabulary: readonly [string, string][] = [
    ['park', 'Parque'], ['school', 'Escuela'], ['fruit', 'Fruta'], ['bread', 'Pan'],
    ['rice', 'Arroz'], ['home', 'Casa'], ['shop', 'Tienda'], ['book', 'Libro'], ['milk', 'Leche'],
  ];
  const usefulWord = vocabulary.find(([english]) => sentence.toLowerCase().split(/[ .]+/).includes(english));
  const action = translation.charAt(0).toUpperCase() + translation.slice(1);
  const conceptual = `${action} = ${baseForm}.` + (usefulWord ? ` ${usefulWord[1]} = ${usefulWord[0]}.` : '');
  const grammar = tense === 'present'
    ? 'Con «yo» usamos I y la forma base del verbo. Después van el lugar u objeto y la frecuencia.'
    : tense === 'past'
      ? 'Empieza con I y usa el verbo en pasado. Algunos cambian de forma. Yesterday suele ir al final.'
      : 'Empieza con I will y añade el verbo en su forma base. Después van los complementos y tomorrow.';
  // A fixed permutation keeps this help stable while the session is active.
  const words = sentence.replace(/\.$/, '').split(' ');
  const mixed = [...words.filter((_, i) => i % 2 === 1).reverse(), ...words.filter((_, i) => i % 2 === 0).reverse()];
  return [conceptual, grammar, `Ordena estas palabras para formar la oración: ${mixed.join(' · ')}`];
}

export const DAY_ONE_EXERCISES: DayOneExercise[] = selectedIds.flatMap(id => {
  const verb = approved.find(item => item.id === id)!;
  return tenses.map((tense, i) => ({
    id: `${id}-${tense}-question`, verbId: id, tense,
    type: writtenTenses[id] === tense ? 'translation' as const :
      listeningTenses[id] === tense ? 'listening' as const : 'multiple-choice' as const,
    question: writtenTenses[id] === tense ? verb.questionTranslations[i] : verb.questions[i],
    completedSentence: verb.questions[i].replace('___', verb.answers[i]),
    spanishSentence: verb.questionTranslations[i],
    verbPhrase: verb.answers[i],
    hints: buildHints(verb.id, verb.translation, tense, verb.questions[i].replace('___', verb.answers[i])),
    ...(writtenTenses[id] === tense ? {} : {
      options: (listeningTenses[id] === tense ? listeningOptions[id] : verb.answers)
        .map((text, j) => ({ id: `${id}-option-${j}`, text })),
    }),
    correctAnswer: writtenTenses[id] === tense ? verb.questions[i].replace('___', verb.answers[i]) : `${id}-option-${i}`,
    explanation: `${TENSE_LABELS[tense]}: ${verb.forms[i]}. ` + (
      tense === 'present' ? 'Con I usamos la forma base para una rutina.' :
      tense === 'past' ? 'Yesterday significa ayer: usamos la forma de pasado.' :
      'Tomorrow significa mañana: usamos will seguido de la forma base.'
    ),
  }));
});
