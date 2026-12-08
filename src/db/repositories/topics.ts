import { count, eq } from 'drizzle-orm';

import { topicPatternFor } from '@/theme/topics';

import { topics, type Topic } from '../schema';
import type { CarlDb } from '../types';

/** Sujet par défaut des imports tant que la détection automatique n'existe pas (étape 3). */
export const UNSORTED_TOPIC_NAME = 'À classer';

/** Retrouve un sujet par son nom exact, ou le crée avec le motif suivant. */
export function findOrCreateTopic(db: CarlDb, name: string, now: Date): Topic {
  const existing = db.select().from(topics).where(eq(topics.name, name)).get();
  if (existing) return existing;

  const total = db.select({ value: count() }).from(topics).get()?.value ?? 0;
  return db
    .insert(topics)
    .values({ name, color: topicPatternFor(total), createdAt: now })
    .returning()
    .get();
}

export function countTopics(db: CarlDb): number {
  return db.select({ value: count() }).from(topics).get()?.value ?? 0;
}
