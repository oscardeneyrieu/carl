import { eq } from 'drizzle-orm';

import { documents, questions, sections, type Question } from '../schema';
import type { CarlDb } from '../types';

import { planOf, scheduleFirstReviews } from './review-plans';

export function getQuestion(db: CarlDb, questionId: number): Question | null {
  return db.select().from(questions).where(eq(questions.id, questionId)).get() ?? null;
}

export interface QuestionEdit {
  prompt: string;
  answer: string;
}

export function updateQuestion(db: CarlDb, questionId: number, edit: QuestionEdit): void {
  db.update(questions).set({ prompt: edit.prompt, answer: edit.answer }).where(eq(questions.id, questionId)).run();
}

export function deleteQuestion(db: CarlDb, questionId: number): void {
  db.delete(questions).where(eq(questions.id, questionId)).run();
}

/**
 * Fin de la première lecture d'une partie (questions de l'encadré faites). Si les rappels
 * du document tournent déjà, ses questions sont planifiées tout de suite ; sinon elles
 * attendent la fin de la lecture et les curseurs. Relire une partie ne change rien.
 */
export function markSectionRead(db: CarlDb, sectionId: number, now: Date): void {
  db.transaction((tx) => {
    const section = tx
      .select({
        readAt: sections.readAt,
        remindersStartedAt: documents.remindersStartedAt,
        intervalScale: documents.intervalScale,
        masteryStep: documents.masteryStep,
      })
      .from(sections)
      .innerJoin(documents, eq(documents.id, sections.documentId))
      .where(eq(sections.id, sectionId))
      .get();
    if (!section) return;

    if (section.readAt === null) tx.update(sections).set({ readAt: now }).where(eq(sections.id, sectionId)).run();
    if (section.remindersStartedAt !== null) scheduleFirstReviews(tx, [sectionId], planOf(section), now);
  });
}
