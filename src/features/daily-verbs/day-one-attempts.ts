import { DAY_ONE_EXERCISES, type DayOneExercise } from './day-one-content';
import { DAY_ONE_ALTERNATIVE_BANKS } from './day-one-alternative-banks';
import { createDayOneSession, getDayOneSummary, type DayOneSession } from './day-one-session';

export type DayOneBank = 'Original' | 'A' | 'B' | 'C';
export const REQUIRED_INDEPENDENT_ANSWERS = 12;

export interface DayOneAttemptResult {
  number: number;
  bank: DayOneBank;
  independentAnswers: number;
  percentage: number;
  reachedTarget: boolean;
}

export interface DayOneAttempt {
  number: number;
  bank: DayOneBank;
  session: DayOneSession;
  history: readonly DayOneAttemptResult[];
}

export function getDayOneBank(number: number): DayOneBank {
  if (!Number.isSafeInteger(number) || number < 1) throw new Error('Número de intento inválido.');
  return number === 1 ? 'Original' : (['A', 'B', 'C'] as const)[(number - 2) % 3];
}

export function getDayOneBankExercises(bank: DayOneBank): readonly DayOneExercise[] {
  return bank === 'Original' ? DAY_ONE_EXERCISES : DAY_ONE_ALTERNATIVE_BANKS[bank];
}

function lessonId(number: number, bank: DayOneBank) {
  return `day-one-attempt-${number}-${bank}`;
}

export function createDayOneAttempt(): DayOneAttempt {
  return {
    number: 1, bank: 'Original', history: [],
    session: createDayOneSession(lessonId(1, 'Original'), DAY_ONE_EXERCISES),
  };
}

export function getDayOneAttemptResult(attempt: DayOneAttempt): DayOneAttemptResult | null {
  // A voluntary reinforcement can have 15 questions but is not a lesson attempt.
  if (attempt.session.lessonId !== lessonId(attempt.number, attempt.bank)) return null;
  const summary = getDayOneSummary(attempt.session);
  if (!summary) return null;
  return {
    number: attempt.number, bank: attempt.bank,
    independentAnswers: summary.independentAnswers,
    percentage: summary.independentAnswers / summary.totalQuestions * 100,
    reachedTarget: summary.independentAnswers >= REQUIRED_INDEPENDENT_ANSWERS,
  };
}

export function retryDayOneAttempt(previous: DayOneAttempt): DayOneAttempt {
  const result = getDayOneAttemptResult(previous);
  if (!result || result.reachedTarget) return previous;
  const number = previous.number + 1;
  const bank = getDayOneBank(number);
  return {
    number, bank, history: [...previous.history, result],
    session: createDayOneSession(lessonId(number, bank), getDayOneBankExercises(bank)),
  };
}
