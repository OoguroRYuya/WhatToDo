import type { SQLiteDatabase } from 'expo-sqlite';
import { getDocs, writeBatch } from 'firebase/firestore';
import { backup, restore } from '../sync';

jest.mock('../firebase', () => ({
  firestore: jest.fn(() => ({})),
}));

const mockBatchSet = jest.fn();
const mockBatchCommit = jest.fn(async () => undefined);

jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db: unknown, ...segs: string[]) => segs.join('/')),
  doc: jest.fn((_db: unknown, ...segs: string[]) => segs.join('/')),
  getDocs: jest.fn(),
  writeBatch: jest.fn(() => ({
    set: mockBatchSet,
    commit: mockBatchCommit,
  })),
}));

function makeSnap(entries: [string, Record<string, unknown>][]) {
  return {
    forEach: (cb: (d: { id: string; data: () => Record<string, unknown> }) => void) => {
      for (const [id, data] of entries) cb({ id, data: () => data });
    },
  };
}

describe('cloud sync (backup & restore)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('backup returns 0 uploaded when there are no unsynced rows', async () => {
    const db = {
      getAllAsync: jest.fn(async () => []),
      runAsync: jest.fn(async () => undefined),
    } as unknown as SQLiteDatabase;

    const res = await backup(db, 'uid-1');
    expect(res).toEqual({ uploaded: 0, skippedNewerInCloud: 0 });
    expect(writeBatch).not.toHaveBeenCalled();
  });

  it('backup uploads unsynced todos and skips rows newer in cloud', async () => {
    const localTodos = [
      {
        id: 't1',
        user_id: 'uid-1',
        title: 'Local newer',
        is_completed: 0,
        due_date: null,
        is_synced: 0,
        is_deleted: 0,
        created_at: '2026-11-30T10:00:00.000Z',
        updated_at: '2026-11-30T12:00:00.000Z',
      },
      {
        id: 't2',
        user_id: 'uid-1',
        title: 'Local older',
        is_completed: 0,
        due_date: null,
        is_synced: 0,
        is_deleted: 0,
        created_at: '2026-11-30T10:00:00.000Z',
        updated_at: '2026-11-30T10:00:00.000Z',
      },
    ];

    const db = {
      getAllAsync: jest.fn(async (sql: string) => (sql.includes('FROM todos') ? localTodos : [])),
      runAsync: jest.fn(async () => undefined),
      withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
    } as unknown as SQLiteDatabase;

    (getDocs as jest.Mock)
      .mockResolvedValueOnce(
        makeSnap([['t2', { updated_at: '2026-11-30T15:00:00.000Z' }]]), // cloud t2 is newer
      )
      .mockResolvedValueOnce(makeSnap([]));

    const res = await backup(db, 'uid-1');
    expect(res).toEqual({ uploaded: 1, skippedNewerInCloud: 1 });
    expect(mockBatchSet).toHaveBeenCalledTimes(1);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('restore adds new cloud todos, updates older local rows, and skips invalid docs', async () => {
    (getDocs as jest.Mock)
      .mockResolvedValueOnce(
        makeSnap([
          [
            't-new',
            {
              title: 'From cloud',
              is_completed: false,
              due_date: '2026-12-01',
              is_deleted: false,
              updated_at: '2026-11-30T12:00:00.000Z',
            },
          ],
          ['t-bad', { title: 'Missing updated_at' }],
        ]),
      )
      .mockResolvedValueOnce(makeSnap([]));

    const db = {
      getFirstAsync: jest.fn(async () => null),
      runAsync: jest.fn(async () => undefined),
      withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
    } as unknown as SQLiteDatabase;

    const res = await restore(db, 'uid-1');
    expect(res).toEqual({ added: 1, updated: 0, removed: 0, keptLocal: 0 });
  });
});

