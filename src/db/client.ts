import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';
import type { CarlDb } from './types';

const DATABASE_NAME = 'carl.db';

export type ExpoDb = ExpoSQLiteDatabase<typeof schema>;

let instance: ExpoDb | null = null;
let opening: Promise<ExpoDb> | null = null;

async function open(): Promise<ExpoDb> {
  if (process.env.EXPO_OS === 'web') await openDatabaseAsync(DATABASE_NAME);
  const sqlite = openDatabaseSync(DATABASE_NAME);
  // Les clés étrangères (suppression en cascade) sont désactivées par défaut dans SQLite.
  sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  instance = drizzle(sqlite, { schema });
  return instance;
}

/**
 * Ouvre la base une seule fois, même si plusieurs appels se chevauchent. Sur le web,
 * attend d'abord le worker WebAssembly : l'API synchrone n'est utilisable qu'ensuite.
 */
export function openDatabase(): Promise<ExpoDb> {
  opening ??= open().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

/** Base ouverte au lancement (les écrans ne s'affichent qu'après `useDatabase`). */
export function getDb(): CarlDb {
  if (!instance) throw new Error('La base locale n’est pas encore ouverte.');
  return instance;
}
