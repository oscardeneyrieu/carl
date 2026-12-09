import { eq } from 'drizzle-orm';

import { isReminderTime } from '@/lib/reminders';

import { settings, type Settings } from '../schema';
import type { CarlDb } from '../types';

const SETTINGS_ID = 1;

export type SettingsUpdate = Partial<Pick<Settings, 'reminderTime' | 'defaultGranularity' | 'theme'>>;

/** Réglages (ligne unique), créés avec leurs valeurs par défaut au premier appel. */
export function getSettings(db: CarlDb): Settings {
  const existing = db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).get();
  if (existing) return existing;
  return db.insert(settings).values({ id: SETTINGS_ID }).returning().get();
}

const THEMES: readonly Settings['theme'][] = ['system', 'light', 'dark'];
const GRANULARITIES: readonly Settings['defaultGranularity'][] = [1, 2, 3];

function validateUpdate(update: SettingsUpdate): void {
  if (update.reminderTime !== undefined && !isReminderTime(update.reminderTime)) {
    throw new RangeError(`Heure de rappel invalide : ${update.reminderTime}`);
  }
  if (update.theme !== undefined && !THEMES.includes(update.theme)) {
    throw new RangeError(`Thème inconnu : ${String(update.theme)}`);
  }
  if (update.defaultGranularity !== undefined && !GRANULARITIES.includes(update.defaultGranularity)) {
    throw new RangeError(`Granularité invalide : ${String(update.defaultGranularity)}`);
  }
}

/** Met à jour les réglages après validation ; une mise à jour vide ne change rien. */
export function updateSettings(db: CarlDb, update: SettingsUpdate): Settings {
  validateUpdate(update);
  const current = getSettings(db);
  if (Object.values(update).every((value) => value === undefined)) return current;
  return db.update(settings).set(update).where(eq(settings.id, SETTINGS_ID)).returning().get();
}
