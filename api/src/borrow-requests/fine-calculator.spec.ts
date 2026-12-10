import {
  calculateFine,
  DEFAULT_FINE_RATE_PER_DAY,
  getConfiguredFineRate,
} from './fine-calculator';

describe('calculateFine', () => {
  const due = new Date('2026-12-10T12:00:00.000Z');

  it('returns 0 for on-time return', () => {
    expect(
      calculateFine(due, new Date('2026-12-10T12:00:00.000Z'), 50),
    ).toBe(0);
  });

  it('returns 0 for early return', () => {
    expect(
      calculateFine(due, new Date('2026-12-08T10:00:00.000Z'), 50),
    ).toBe(0);
  });

  it('returns one day fine when returned exactly 1 day late', () => {
    expect(
      calculateFine(due, new Date('2026-12-11T12:00:00.000Z'), 50),
    ).toBe(50);
  });

  it('calculates multiple days late and rounds to 2 decimal places', () => {
    expect(
      calculateFine(due, new Date('2026-12-15T12:00:00.000Z'), 50),
    ).toBe(250);
    expect(
      calculateFine(due, new Date('2026-12-13T12:00:00.000Z'), 12.345),
    ).toBe(37.04);
  });

  it('rounds partial-day lateness up to full overdue days', () => {
    // 1 minute late -> 1 overdue day
    expect(
      calculateFine(due, new Date('2026-12-10T12:01:00.000Z'), 50),
    ).toBe(50);

    // 25 hours late -> 2 overdue days
    expect(
      calculateFine(due, new Date('2026-12-11T13:00:00.000Z'), 50),
    ).toBe(100);
  });

  it('throws on invalid dates or negative/non-finite rates', () => {
    expect(() => calculateFine('not-a-date', due, 50)).toThrow(
      'Invalid dueDate',
    );
    expect(() => calculateFine(due, 'not-a-date', 50)).toThrow(
      'Invalid returnDate',
    );
    expect(() =>
      calculateFine(due, new Date('2026-12-11T12:00:00.000Z'), -10),
    ).toThrow('ratePerDay must be a finite non-negative number');
    expect(() =>
      calculateFine(due, new Date('2026-12-11T12:00:00.000Z'), Number.NaN),
    ).toThrow('ratePerDay must be a finite non-negative number');
    expect(() =>
      calculateFine(due, new Date('2026-12-11T12:00:00.000Z'), Infinity),
    ).toThrow('ratePerDay must be a finite non-negative number');
  });

  it('reads configurable FINE_RATE_PER_DAY with default 50 KSh', () => {
    expect(getConfiguredFineRate(undefined)).toBe(DEFAULT_FINE_RATE_PER_DAY);
    expect(getConfiguredFineRate('')).toBe(DEFAULT_FINE_RATE_PER_DAY);
    expect(getConfiguredFineRate('75')).toBe(75);
    expect(() => getConfiguredFineRate('-5')).toThrow(
      'FINE_RATE_PER_DAY must be a finite non-negative number',
    );
    expect(() => getConfiguredFineRate('abc')).toThrow(
      'FINE_RATE_PER_DAY must be a finite non-negative number',
    );
  });
});
