import { asc, count, eq, inArray, or } from 'drizzle-orm';

import { topicPatternFor } from '@/theme/topics';

import { topicLinks, topics, type Topic } from '../schema';
import type { CarlDb } from '../types';

/** Sujet de secours quand l'analyse ne propose rien d'utilisable. */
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

/** Noms des sujets existants, du plus ancien au plus récent (proposés à l'import). */
export function listTopicNames(db: CarlDb): string[] {
  return db
    .select({ name: topics.name })
    .from(topics)
    .orderBy(asc(topics.createdAt), asc(topics.id))
    .all()
    .map((row) => row.name);
}

/** Relie un sujet à des sujets existants (lien symétrique, stocké une fois ; les noms inconnus sont ignorés). */
export function linkTopics(db: CarlDb, topicId: number, relatedNames: readonly string[]): void {
  if (relatedNames.length === 0) return;
  const related = db
    .select({ id: topics.id })
    .from(topics)
    .where(inArray(topics.name, [...relatedNames]))
    .all()
    .filter((row) => row.id !== topicId);
  for (const { id } of related) {
    db.insert(topicLinks)
      .values({ topicAId: Math.min(id, topicId), topicBId: Math.max(id, topicId) })
      .onConflictDoNothing()
      .run();
  }
}

/** Sujets reliés à un sujet, par nom. */
export function listLinkedTopicNames(db: CarlDb, topicId: number): string[] {
  const links = db
    .select()
    .from(topicLinks)
    .where(or(eq(topicLinks.topicAId, topicId), eq(topicLinks.topicBId, topicId)))
    .all();
  const ids = links.map((link) => (link.topicAId === topicId ? link.topicBId : link.topicAId));
  if (ids.length === 0) return [];
  return db
    .select({ name: topics.name })
    .from(topics)
    .where(inArray(topics.id, ids))
    .orderBy(asc(topics.name))
    .all()
    .map((row) => row.name);
}
