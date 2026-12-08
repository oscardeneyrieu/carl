import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Base synchrone : expo-sqlite dans l'app, better-sqlite3 dans les tests.
 * Les repositories ne dépendent que de ce type, jamais du pilote.
 */
// `any` : le type de résultat d’écriture diffère selon le pilote.
export type CarlDb = BaseSQLiteDatabase<'sync', any, typeof schema>;
