import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import { openDatabase } from './client';
import migrations from './migrations/migrations';
import { seedIfEmpty } from './seed';

let preparing: Promise<void> | null = null;

/**
 * Ouvre la base, applique les migrations Drizzle puis le seed d'exemple. Une seule
 * préparation à la fois (remontage, rechargement à chaud) ; un échec permet de réessayer.
 */
export function prepareDatabase(): Promise<void> {
  preparing ??= (async () => {
    const db = await openDatabase();
    await migrate(db, migrations);
    seedIfEmpty(db, new Date());
  })().catch((error: unknown) => {
    preparing = null;
    throw error;
  });
  return preparing;
}
