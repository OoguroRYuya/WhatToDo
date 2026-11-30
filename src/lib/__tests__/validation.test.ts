import {
  LIMITS,
  checkContent,
  checkDueDate,
  checkEmail,
  checkPassword,
  checkPin,
  checkTitle,
  sanitizeLine,
  sanitizeText,
} from '../validation';

describe('sanitizeLine', () => {
  it('trims, collapses whitespace, and strips control characters', () => {
    expect(sanitizeLine('  Buy   milk \u0000\u200B today  ')).toBe('Buy milk today');
  });
});

describe('sanitizeText', () => {
  it('normalises CRLF to LF and trims ends', () => {
    expect(sanitizeText('  Line 1\r\nLine 2\rLine 3  ')).toBe('Line 1\nLine 2\nLine 3');
  });
});

describe('checkEmail', () => {
  it('accepts valid email addresses', () => {
    expect(checkEmail('user@example.com')).toEqual({ ok: true });
  });

  it('rejects empty or invalid email addresses', () => {
    expect(checkEmail('   ').ok).toBe(false);
    expect(checkEmail('not-an-email').ok).toBe(false);
    expect(checkEmail('user@domain').ok).toBe(false);
  });
});

describe('checkPassword', () => {
  it('only requires non-empty password on sign-in', () => {
    expect(checkPassword('123', false)).toEqual({ ok: true });
    expect(checkPassword('', false).ok).toBe(false);
  });

  it('enforces length, letter, and digit on registration', () => {
    expect(checkPassword('short1', true).ok).toBe(false);
    expect(checkPassword('allletters', true).ok).toBe(false);
    expect(checkPassword('12345678', true).ok).toBe(false);
    expect(checkPassword('ValidPass1', true)).toEqual({ ok: true });
  });
});

describe('checkTitle', () => {
  it('requires non-empty title within limit', () => {
    expect(checkTitle('   ').ok).toBe(false);
    expect(checkTitle('a'.repeat(LIMITS.title + 1)).ok).toBe(false);
    expect(checkTitle('Finish report').ok).toBe(true);
  });
});

describe('checkContent', () => {
  it('rejects content exceeding max limit', () => {
    expect(checkContent('Hello')).toEqual({ ok: true });
    expect(checkContent('a'.repeat(LIMITS.content + 1)).ok).toBe(false);
  });
});

describe('checkDueDate', () => {
  it('allows empty date and valid calendar dates', () => {
    expect(checkDueDate('')).toEqual({ ok: true });
    expect(checkDueDate('2026-11-30')).toEqual({ ok: true });
    expect(checkDueDate('2024-02-29')).toEqual({ ok: true }); // leap year
  });

  it('rejects malformed or non-existent calendar dates', () => {
    expect(checkDueDate('30-11-2026').ok).toBe(false);
    expect(checkDueDate('2026-02-29').ok).toBe(false); // non-leap year
    expect(checkDueDate('2026-13-01').ok).toBe(false);
  });
});

describe('checkPin', () => {
  it('accepts 4 to 8 digits and rejects non-digits', () => {
    expect(checkPin('1234')).toEqual({ ok: true });
    expect(checkPin('12345678')).toEqual({ ok: true });
    expect(checkPin('123').ok).toBe(false);
    expect(checkPin('123456789').ok).toBe(false);
    expect(checkPin('12ab').ok).toBe(false);
  });
});

