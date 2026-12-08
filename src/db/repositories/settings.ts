import { eq } from 'drizzle-orm';

import { settings, type Settings } from '../schema';
import type { CarlDb } from '../types';

const SETTINGS_ID = 1;

/** Réglages (ligne unique), créés avec leurs valeurs par défaut au premier appel. */
export function getSettings(db: CarlDb): Settings {
  const existing = db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).get();
  if (existing) return existing;
  return db.insert(settings).values({ id: SETTINGS_ID }).returning().get();
}
