import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '@/db/schema';
import type { CarlDb } from '@/db/types';

const MIGRATIONS_FOLDER = path.join(__dirname, '..', 'db', 'migrations');

/** Base SQLite en mémoire, migrée comme celle de l'app. */
export function createTestDb(): CarlDb {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
