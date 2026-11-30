import type { SQLiteDatabase } from 'expo-sqlite';
import { getDailyQuote } from '../quotes';
import { localDate } from '../time';

function makeDb(initialBody?: string) {
  let cachedBody: string | null = initialBody ?? null;
  return {
    getFirstAsync: jest.fn(async () => (cachedBody ? { body: cachedBody } : null)),
    runAsync: jest.fn(async (_sql: string, _key: string, body: string) => {
      cachedBody = body;
    }),
  } as unknown as SQLiteDatabase;
}

describe('getDailyQuote', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fetches from ZenQuotes, caches in SQLite, and reuses in-memory cache', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      json: async () => [{ q: 'Stay focused.', a: 'Ada Lovelace' }],
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const db = makeDb();
    const first = await getDailyQuote(db, { force: true });
    expect(first).toEqual({
      quote: { text: 'Stay focused.', author: 'Ada Lovelace', source: 'ZenQuotes' },
      stale: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Second call on the same day should hit memory cache without calling fetch
    const second = await getDailyQuote(db);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to DummyJSON when ZenQuotes returns rate-limit notice', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ q: 'Too many requests.', a: 'zenquotes.io' }],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ quote: 'Keep shipping.', author: 'Grace Hopper' }),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const db = makeDb();
    const result = await getDailyQuote(db, { force: true });
    expect(result).toEqual({
      quote: { text: 'Keep shipping.', author: 'Grace Hopper', source: 'DummyJSON' },
      stale: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns stale cached quote when both APIs fail', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error('Network down');
    }) as unknown as typeof fetch;

    const yesterdayQuote = JSON.stringify({
      quote: { text: 'Cached wisdom', author: 'Someone', source: 'ZenQuotes' },
      day: '2000-01-01',
    });
    const db = makeDb(yesterdayQuote);

    const result = await getDailyQuote(db, { force: true });
    expect(result).toEqual({
      quote: { text: 'Cached wisdom', author: 'Someone', source: 'ZenQuotes' },
      stale: true,
    });
  });

  it('reads today quote from SQLite cache when force is false', async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const todayQuote = JSON.stringify({
      quote: { text: 'From SQLite', author: 'Author', source: 'DummyJSON' },
      day: localDate(),
    });
    let freshGetDailyQuote!: typeof getDailyQuote;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      freshGetDailyQuote = (require('../quotes') as typeof import('../quotes')).getDailyQuote;
    });
    const db = makeDb(todayQuote);
    const result = await freshGetDailyQuote(db);
    expect(result).toEqual({
      quote: { text: 'From SQLite', author: 'Author', source: 'DummyJSON' },
      stale: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

