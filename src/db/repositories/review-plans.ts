import { and, eq, inArray, isNotNull } from 'drizzle-orm';

import { afterFirstReading, plannedIntervals, type ReviewPlan } from '@/lib/scheduler';

import { documents, questions, reviewStates, sections } from '../schema';
import type { CarlDb } from '../types';

/** Curseurs de fin de lecture, propres à chaque document. */
export interface DocumentReviewSettings {
  /** Questions de ce document par séance ; `null` : toutes. */
  sessionCap: number | null;
  intervalScale: number;
  /** Dernier palier avant « acquise » ; `null` : chaque année, toujours. */
  masteryStep: number | null;
}

export const DEFAULT_REVIEW_SETTINGS: DocumentReviewSettings = { sessionCap: null, intervalScale: 1, masteryStep: 6 };
const MAX_SESSION_CAP = 500;


export function planOf(settings: Pick<DocumentReviewSettings, 'intervalScale' | 'masteryStep'>): ReviewPlan {
  return { intervalScale: settings.intervalScale, masteryStep: settings.masteryStep };
}

function validate(settings: DocumentReviewSettings): void {
  plannedIntervals(planOf(settings));
  const cap = settings.sessionCap;
  if (cap !== null && (!Number.isInteger(cap) || cap < 1 || cap > MAX_SESSION_CAP)) {
    throw new RangeError(`Nombre de questions par séance invalide : ${cap}`);
  }
}

export interface DocumentReminders extends DocumentReviewSettings {
  title: string;
  remindersStartedAt: Date | null;
}

/** Réglages et état des rappels d'un document, `null` s'il n'existe pas. */
export function getDocumentReminders(db: CarlDb, documentId: number): DocumentReminders | null {
  return (
    db
      .select({
        title: documents.title,
        sessionCap: documents.sessionCap,
        intervalScale: documents.intervalScale,
        masteryStep: documents.masteryStep,
        remindersStartedAt: documents.remindersStartedAt,
      })
      .from(documents)
      .where(eq(documents.id, documentId))
      .get() ?? null
  );
}

/** Questions encore à l'étape 0 des parties données : étape 1, premier intervalle du plan. */
export function scheduleFirstReviews(tx: CarlDb, sectionIds: readonly number[], plan: ReviewPlan, now: Date): void {
  if (sectionIds.length === 0) return;
  const ids = tx
    .select({ id: questions.id })
    .from(questions)
    .where(inArray(questions.sectionId, [...sectionIds]))
    .all()
    .map((row) => row.id);
  if (ids.length === 0) return;
  tx.update(reviewStates)
    .set(afterFirstReading(now, plan))
    .where(and(inArray(reviewStates.questionId, ids), eq(reviewStates.step, 0)))
    .run();
}

/**
 * Fin de la première lecture : enregistre les curseurs et lance les rappels du document.
 * Les questions des parties lues partent au premier palier. Appelé de nouveau, ne change
 * que les réglages : les dates déjà prévues bougent à la prochaine réponse.
 */
export function startReminders(db: CarlDb, documentId: number, settings: DocumentReviewSettings, now: Date): void {
  validate(settings);
  db.transaction((tx) => {
    const current = tx
      .select({ remindersStartedAt: documents.remindersStartedAt })
      .from(documents)
      .where(eq(documents.id, documentId))
      .get();
    if (!current) return;

    tx.update(documents)
      .set({
        sessionCap: settings.sessionCap,
        intervalScale: settings.intervalScale,
        masteryStep: settings.masteryStep,
        remindersStartedAt: current.remindersStartedAt ?? now,
      })
      .where(eq(documents.id, documentId))
      .run();

    const readSections = tx
      .select({ id: sections.id })
      .from(sections)
      .where(and(eq(sections.documentId, documentId), isNotNull(sections.readAt)))
      .all()
      .map((row) => row.id);
    scheduleFirstReviews(tx, readSections, planOf(settings), now);
  });
}
