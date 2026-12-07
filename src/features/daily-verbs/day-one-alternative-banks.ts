import { TENSE_LABELS, type DayOneExercise } from './day-one-content';
import type { VerbTense } from './types';

type Verb = 'go' | 'eat' | 'work' | 'buy' | 'drive';
type Mode = 'multiple-choice' | 'translation' | 'listening';
// Braces identify the complete verb phrase for feedback and gap selection.
// Last two fields: incorrect verb phrases for selection, full English sentences
// for listening. Writing retains I to respect the existing evaluator contract.
type Row = readonly [Verb, VerbTense, Mode, string, string, string, string, string];
const rows: Record<'A' | 'B' | 'C', readonly Row[]> = {
  A: [
    ['go', 'present', 'translation', 'I {go} to the library every week.', 'Voy a la biblioteca todas las semanas.', 'Biblioteca = library.', '', ''],
    ['go', 'past', 'listening', 'We {went} to the beach yesterday.', 'Fuimos a la playa ayer.', 'Playa = beach.', 'Yesterday, we went to the library.', 'Tomorrow, we will go to the beach.'],
    ['go', 'future', 'multiple-choice', 'She {will not go} to school tomorrow.', 'Ella no irá a la escuela mañana.', 'Escuela = school.', 'did not go', 'does not go'],
    ['eat', 'present', 'multiple-choice', 'He {eats} an egg every day.', 'Él come un huevo todos los días.', 'Huevo = egg.', 'eat', 'ate'],
    ['eat', 'past', 'translation', 'I {did not eat} rice yesterday.', 'No comí arroz ayer.', 'Arroz = rice.', '', ''],
    ['eat', 'future', 'listening', 'They {will eat} soup tomorrow.', 'Ellos comerán sopa mañana.', 'Sopa = soup.', 'Tomorrow, they will eat bread.', 'Yesterday, they ate soup.'],
    ['work', 'present', 'listening', 'She {does not work} on Sundays.', 'Ella no trabaja los domingos.', 'Domingos = Sundays.', 'On Sundays, she works.', 'On Mondays, she does not work.'],
    ['work', 'past', 'multiple-choice', 'We {worked} at school yesterday.', 'Trabajamos en la escuela ayer.', 'Escuela = school.', 'work', 'will work'],
    ['work', 'future', 'translation', 'I {will work} in a shop tomorrow.', 'Trabajaré en una tienda mañana.', 'Tienda = shop.', '', ''],
    ['buy', 'present', 'translation', 'I {do not buy} sweets every week.', 'No compro dulces todas las semanas.', 'Dulces = sweets.', '', ''],
    ['buy', 'past', 'multiple-choice', 'He {bought} a pen yesterday.', 'Él compró un bolígrafo ayer.', 'Bolígrafo = pen.', 'buy', 'buys'],
    ['buy', 'future', 'listening', 'We {will buy} apples tomorrow.', 'Compraremos manzanas mañana.', 'Manzanas = apples.', 'Tomorrow, we will buy oranges.', 'Yesterday, we bought apples.'],
    ['drive', 'present', 'multiple-choice', 'They {do not drive} to school every day.', 'Ellos no conducen a la escuela todos los días.', 'Escuela = school.', 'does not drive', 'did not drove'],
    ['drive', 'past', 'translation', 'I {drove} to the beach yesterday.', 'Conduje hasta la playa ayer.', 'Playa = beach.', '', ''],
    ['drive', 'future', 'listening', 'He {will not drive} to work tomorrow.', 'Él no conducirá al trabajo mañana.', 'Trabajo = work.', 'Tomorrow, he will drive to work.', 'Tomorrow, he will not drive to school.'],
  ],
  B: [
    ['go', 'present', 'translation', 'I {do not go} to the cinema every week.', 'No voy al cine todas las semanas.', 'Cine = cinema.', '', ''],
    ['go', 'past', 'listening', 'They {did not go} to the shop yesterday.', 'Ellos no fueron a la tienda ayer.', 'Tienda = shop.', 'Yesterday, they went to the shop.', 'Yesterday, they did not go to school.'],
    ['go', 'future', 'multiple-choice', 'We {will go} to the zoo tomorrow.', 'Iremos al zoológico mañana.', 'Zoológico = zoo.', 'went', 'goes'],
    ['eat', 'present', 'multiple-choice', 'She {does not eat} meat every day.', 'Ella no come carne todos los días.', 'Carne = meat.', 'do not eat', 'does not eats'],
    ['eat', 'past', 'translation', 'I {ate} an orange yesterday.', 'Comí una naranja ayer.', 'Naranja = orange.', '', ''],
    ['eat', 'future', 'listening', 'We {will not eat} fish tomorrow.', 'No comeremos pescado mañana.', 'Pescado = fish.', 'Tomorrow, we will eat fish.', 'Tomorrow, we will not eat rice.'],
    ['work', 'present', 'listening', 'They {work} in a cafe every day.', 'Ellos trabajan en una cafetería todos los días.', 'Cafetería = cafe.', 'Every day, they work in a shop.', 'Every day, they do not work in a cafe.'],
    ['work', 'past', 'multiple-choice', 'She {did not work} at home yesterday.', 'Ella no trabajó en casa ayer.', 'Casa = home.', 'does not work', 'did not worked'],
    ['work', 'future', 'translation', 'I {will not work} on Saturday.', 'No trabajaré el sábado.', 'Sábado = Saturday.', '', ''],
    ['buy', 'present', 'translation', 'I {buy} eggs every week.', 'Compro huevos todas las semanas.', 'Huevos = eggs.', '', ''],
    ['buy', 'past', 'multiple-choice', 'They {did not buy} milk yesterday.', 'Ellos no compraron leche ayer.', 'Leche = milk.', 'do not buy', 'did not bought'],
    ['buy', 'future', 'listening', 'She {will buy} a bag tomorrow.', 'Ella comprará una bolsa mañana.', 'Bolsa = bag.', 'Tomorrow, she will buy a hat.', 'Yesterday, she bought a bag.'],
    ['drive', 'present', 'multiple-choice', 'He {drives} to the station every day.', 'Él conduce a la estación todos los días.', 'Estación = station.', 'drive', 'drove'],
    ['drive', 'past', 'translation', 'I {did not drive} to school yesterday.', 'No conduje a la escuela ayer.', 'Escuela = school.', '', ''],
    ['drive', 'future', 'listening', 'You {will drive} to the lake tomorrow.', 'Tú conducirás hasta el lago mañana.', 'Lago = lake.', 'Tomorrow, you will drive to the park.', 'Yesterday, you drove to the lake.'],
  ],
  C: [
    ['go', 'present', 'translation', 'I {go} to the market every week.', 'Voy al mercado todas las semanas.', 'Mercado = market.', '', ''],
    ['go', 'past', 'listening', 'She {went} to the museum yesterday.', 'Ella fue al museo ayer.', 'Museo = museum.', 'Yesterday, she went to the zoo.', 'Yesterday, she did not go to the museum.'],
    ['go', 'future', 'multiple-choice', 'They {will not go} to the beach tomorrow.', 'Ellos no irán a la playa mañana.', 'Playa = beach.', 'did not go', 'does not go'],
    ['eat', 'present', 'multiple-choice', 'We {eat} bananas every day.', 'Comemos plátanos todos los días.', 'Plátanos = bananas.', 'eats', 'ate'],
    ['eat', 'past', 'translation', 'I {did not eat} cheese yesterday.', 'No comí queso ayer.', 'Queso = cheese.', '', ''],
    ['eat', 'future', 'listening', 'He {will eat} chicken tomorrow.', 'Él comerá pollo mañana.', 'Pollo = chicken.', 'Tomorrow, he will eat fish.', 'Yesterday, he ate chicken.'],
    ['work', 'present', 'listening', 'We {do not work} on Fridays.', 'No trabajamos los viernes.', 'Viernes = Fridays.', 'On Fridays, we work.', 'On Tuesdays, we do not work.'],
    ['work', 'past', 'multiple-choice', 'He {worked} in a hotel yesterday.', 'Él trabajó en un hotel ayer.', 'Hotel = hotel.', 'works', 'will work'],
    ['work', 'future', 'translation', 'I {will work} at the library tomorrow.', 'Trabajaré en la biblioteca mañana.', 'Biblioteca = library.', '', ''],
    ['buy', 'present', 'translation', 'I {do not buy} juice every week.', 'No compro jugo todas las semanas.', 'Jugo = juice.', '', ''],
    ['buy', 'past', 'multiple-choice', 'We {bought} a ball yesterday.', 'Compramos una pelota ayer.', 'Pelota = ball.', 'buy', 'buys'],
    ['buy', 'future', 'listening', 'They {will not buy} bread tomorrow.', 'Ellos no comprarán pan mañana.', 'Pan = bread.', 'Tomorrow, they will buy bread.', 'Tomorrow, they will not buy milk.'],
    ['drive', 'present', 'multiple-choice', 'She {does not drive} to the hospital every day.', 'Ella no conduce al hospital todos los días.', 'Hospital = hospital.', 'do not drive', 'does not drives'],
    ['drive', 'past', 'translation', 'I {drove} to the hotel yesterday.', 'Conduje hasta el hotel ayer.', 'Hotel = hotel.', '', ''],
    ['drive', 'future', 'listening', 'We {will drive} to the farm tomorrow.', 'Conduciremos hasta la granja mañana.', 'Granja = farm.', 'Tomorrow, we will drive to the beach.', 'Yesterday, we drove to the farm.'],
  ],
};

const translations: Record<Verb, string> = {
  go: 'Ir', eat: 'Comer', work: 'Trabajar', buy: 'Comprar', drive: 'Conducir',
};

function grammar(tense: VerbTense, phrase: string, subject: string): string {
  if (tense === 'future') return phrase.includes('not')
    ? 'Para el futuro negativo: sujeto + will not + verbo base + complemento.'
    : 'Para el futuro: sujeto + will + verbo base + complemento.';
  if (tense === 'past') return phrase.includes('not')
    ? 'Para el pasado negativo: sujeto + did not + verbo base + complemento; el verbo no va en pasado.'
    : 'Para el pasado: sujeto + verbo en pasado + complemento. Estos verbos pueden ser irregulares.';
  if (phrase.includes('not')) return `Para el presente negativo: sujeto + ${phrase.startsWith('does') ? 'does not' : 'do not'} + verbo base + complemento.`;
  return ['He', 'She'].includes(subject)
    ? 'En presente, con he o she añade -s o -es al verbo: goes, eats, works, buys, drives.'
    : 'En presente, con I, you, we o they usa el verbo base y después el complemento.';
}

function listeningMeaning(sentence: string): string {
  // Move the time phrase; preserve subject, polarity, place and meaning.
  const match = sentence.match(/^(.*?) (yesterday|tomorrow|every day|on Sundays|on Fridays)\.$/);
  if (!match) throw new Error('Falta una expresión temporal para la opción de escucha.');
  const [, clause, time] = match;
  return `${time.charAt(0).toUpperCase()}${time.slice(1)}, ${clause.charAt(0).toLowerCase()}${clause.slice(1)}.`;
}

function buildBank(bank: 'A' | 'B' | 'C'): DayOneExercise[] {
  return rows[bank].map(([verbId, tense, type, template, spanishSentence, vocabulary, wrong1, wrong2]) => {
    const verbPhrase = template.match(/\{([^{}]+)\}/)![1];
    const completedSentence = template.replace(/[{}]/g, '');
    const subject = template.split(' ')[0];
    const structure = grammar(tense, verbPhrase, subject);
    const words = completedSentence.replace(/\.$/, '').split(' ');
    const mixed = [...words.filter((_, i) => i % 2).reverse(), ...words.filter((_, i) => i % 2 === 0).reverse()];
    const id = `day-one-${bank.toLowerCase()}-${verbId}-${tense}`;
    const correctText = type === 'listening' ? listeningMeaning(completedSentence) : verbPhrase;
    const choices = [wrong1, correctText, wrong2];
    return {
      id, verbId, tense, type, completedSentence, spanishSentence, verbPhrase,
      question: type === 'translation' ? spanishSentence : type === 'listening'
        ? 'Escucha y elige la oración con el mismo significado.'
        : template.replace(/\{[^{}]+\}/, '___'),
      ...(type === 'translation' ? {} : {
        options: choices.map((text, i) => ({ id: `${id}-option-${i}`, text })),
      }),
      correctAnswer: type === 'translation' ? completedSentence : `${id}-option-1`,
      explanation: `${TENSE_LABELS[tense]}: ${verbPhrase}. ${structure}`,
      hints: [
        `${translations[verbId]} = ${verbId}. ${vocabulary}`,
        structure,
        `Ordena estas palabras para formar la oración: ${mixed.join(' · ')}`,
      ],
    };
  });
}

// Reusable content only. Nothing here selects a bank for the active lesson.
export const DAY_ONE_ALTERNATIVE_BANKS: Record<'A' | 'B' | 'C', readonly DayOneExercise[]> = {
  A: buildBank('A'), B: buildBank('B'), C: buildBank('C'),
};
