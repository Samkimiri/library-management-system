const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Default overdue fine rate in KSh per overdue day when `FINE_RATE_PER_DAY`
 * is not configured in the environment.
 */
export const DEFAULT_FINE_RATE_PER_DAY = 50;

/**
 * Reads and validates the configured daily fine rate from `FINE_RATE_PER_DAY`.
 */
export function getConfiguredFineRate(
  rawRate: string | undefined = process.env.FINE_RATE_PER_DAY,
): number {
  if (rawRate === undefined || rawRate.trim() === '') {
    return DEFAULT_FINE_RATE_PER_DAY;
  }

  const parsed = Number(rawRate);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error('FINE_RATE_PER_DAY must be a finite non-negative number');
  }

  return parsed;
}

function toValidTimestamp(value: Date | string, label: string): number {
  const date = value instanceof Date ? value : new Date(value);
  const timestamp = date.getTime();
  if (!Number.isFinite(timestamp)) {
    throw new Error(`Invalid ${label}`);
  }
  return timestamp;
}

/**
 * Calculates the overdue fine rounded to two decimal places. Any partial
 * overdue day is rounded up to a full day using `Math.ceil`.
 */
export function calculateFine(
  dueDate: Date | string,
  returnDate: Date | string,
  ratePerDay: number = getConfiguredFineRate(),
): number {
  const dueTimestamp = toValidTimestamp(dueDate, 'dueDate');
  const returnTimestamp = toValidTimestamp(returnDate, 'returnDate');

  if (typeof ratePerDay !== 'number' || !Number.isFinite(ratePerDay) || ratePerDay < 0) {
    throw new Error('ratePerDay must be a finite non-negative number');
  }

  if (returnTimestamp <= dueTimestamp) {
    return 0;
  }

  const overdueDays = Math.ceil((returnTimestamp - dueTimestamp) / MS_PER_DAY);
  return Math.round(overdueDays * ratePerDay * 100) / 100;
}
