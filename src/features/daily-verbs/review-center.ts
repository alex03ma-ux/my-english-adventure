import { getDayOneAttemptResult, type DayOneAttempt, type DayOneBank } from './day-one-attempts';
import type { DayOneSession } from './day-one-session';

export interface TemporaryReviewSource {
  readonly attemptNumber: number;
  readonly bank: DayOneBank;
  readonly session: DayOneSession;
}

function freezeSnapshot<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
}

// A single latest completed assessment, held in memory only. No storage, API,
// mastery updates or review results are written back to the assessment.
export function createTemporaryReviewCenter() {
  let source: TemporaryReviewSource | null = null;
  let lastPublished: DayOneSession | null = null;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => source,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    publish(attempt: DayOneAttempt): boolean {
      if (!getDayOneAttemptResult(attempt) || attempt.session === lastPublished) return false;
      source = freezeSnapshot(JSON.parse(JSON.stringify({
        attemptNumber: attempt.number, bank: attempt.bank, session: attempt.session,
      })) as TemporaryReviewSource);
      lastPublished = attempt.session;
      listeners.forEach(listener => listener());
      return true;
    },
  };
}

export const temporaryReviewCenter = createTemporaryReviewCenter();
