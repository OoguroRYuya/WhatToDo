import { addDays, dueLabel, isOverdue, localDate, stampTime } from '../time';

describe('time helpers', () => {
  it('formats localDate as YYYY-MM-DD', () => {
    const d = new Date(2026, 10, 5); // 5 Nov 2026
    expect(localDate(d)).toBe('2026-11-05');
  });

  it('adds and subtracts days accurately across month boundaries', () => {
    const base = new Date(2026, 10, 30); // 30 Nov 2026
    expect(addDays(1, base)).toBe('2026-12-01');
    expect(addDays(-1, base)).toBe('2026-11-29');
  });

  it('returns human-friendly dueLabel for today, tomorrow, yesterday, and null', () => {
    expect(dueLabel(null)).toBeNull();
    expect(dueLabel(localDate())).toBe('Today');
    expect(dueLabel(addDays(1))).toBe('Tomorrow');
    expect(dueLabel(addDays(-1))).toBe('Yesterday');
  });

  it('detects overdue incomplete todos', () => {
    expect(isOverdue(null, false)).toBe(false);
    expect(isOverdue(addDays(-1), true)).toBe(false);
    expect(isOverdue(addDays(-1), false)).toBe(true);
    expect(isOverdue(localDate(), false)).toBe(false);
    expect(isOverdue(addDays(1), false)).toBe(false);
  });

  it('formats stampTime for null and today timestamps', () => {
    expect(stampTime(null)).toBeNull();
    const now = new Date();
    const result = stampTime(now.toISOString());
    expect(result).toMatch(/^\d{2}:\d{2}$/);
  });
});

