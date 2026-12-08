import { listDocuments } from '@/db/repositories';
import type { prepareDatabase as PrepareDatabase } from '@/db/prepare-database';
import { createTestDb } from '@/test-utils/test-db';

const mockOpen = jest.fn();
const mockMigrate = jest.fn();

jest.mock('@/db/client', () => ({ openDatabase: () => mockOpen() }));
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({
  migrate: (...args: unknown[]) => mockMigrate(...args),
}));
jest.mock('@/db/migrations/migrations', () => ({ journal: { entries: [] }, migrations: {} }));

/** La préparation est mémorisée au niveau du module : un module neuf par test. */
function loadPrepare(): typeof PrepareDatabase {
  let prepare!: typeof PrepareDatabase;
  jest.isolateModules(() => {
    prepare = (jest.requireActual('@/db/prepare-database') as { prepareDatabase: typeof PrepareDatabase })
      .prepareDatabase;
  });
  return prepare;
}

beforeEach(() => {
  mockOpen.mockReset();
  mockMigrate.mockReset().mockResolvedValue(undefined);
});

describe('prepareDatabase', () => {
  it('opens, migrates and seeds', async () => {
    const db = createTestDb();
    mockOpen.mockResolvedValue(db);

    await loadPrepare()();

    expect(mockMigrate).toHaveBeenCalledWith(db, expect.anything());
    expect(listDocuments(db)).toHaveLength(1);
  });

  it('runs once for overlapping calls', async () => {
    mockOpen.mockResolvedValue(createTestDb());
    const prepare = loadPrepare();

    await Promise.all([prepare(), prepare()]);
    await prepare();

    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockMigrate).toHaveBeenCalledTimes(1);
  });

  it('allows a new attempt after a failure', async () => {
    mockOpen.mockRejectedValueOnce(new Error('disque plein')).mockResolvedValue(createTestDb());
    const prepare = loadPrepare();

    await expect(prepare()).rejects.toThrow('disque plein');
    await expect(prepare()).resolves.toBeUndefined();
    expect(mockOpen).toHaveBeenCalledTimes(2);
  });
});
