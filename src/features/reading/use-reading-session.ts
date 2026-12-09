import { useState } from 'react';

import type { ReadingDocument, ReadingQuestion, ReadingSection } from '@/db/repositories';

interface BoxState {
  /** Partie dont l'encadré de questions est ouvert. */
  openSectionId: number | null;
  questionIndex: number;
  /** Question dont la réponse est affichée : une autre question repart masquée. */
  revealedQuestionId: number | null;
}

export interface ReadingSession {
  /** Parties affichées : les parties lues, puis la première non lue. */
  visibleSections: readonly ReadingSection[];
  /** Partie en cours (la première non lue), `null` quand tout est lu. */
  current: ReadingSection | null;
  finished: boolean;
  /** L'encadré de la partie en cours est ouvert : la question et la barre de réponse sont affichées. */
  boxOpen: boolean;
  question: ReadingQuestion | null;
  questionIndex: number;
  questionCount: number;
  revealed: boolean;
  /** Ouvre l'encadré ; une partie sans question est simplement terminée. */
  openBox: () => void;
  closeBox: () => void;
  reveal: () => void;
  answer: () => void;
}

const CLOSED: BoxState = { openSectionId: null, questionIndex: 0, revealedQuestionId: null };

/** Index de la première partie non lue ; le nombre de parties quand tout est lu. */
export function firstUnreadIndex(document: ReadingDocument | null): number {
  const sections = document?.sections ?? [];
  const index = sections.findIndex((section) => !section.read);
  return index === -1 ? sections.length : index;
}

/**
 * Première lecture en un seul fil : le texte des parties, chacune suivie de son encadré de
 * questions. Quand la dernière question d'un encadré reçoit une réponse, `markRead` enregistre
 * la partie comme lue et la suivante apparaît (le document relu donne la nouvelle position).
 */
export function useReadingSession(document: ReadingDocument | null, markRead: (sectionId: number) => void): ReadingSession {
  const [box, setBox] = useState<BoxState>(CLOSED);

  const sections = document?.sections ?? [];
  const currentIndex = firstUnreadIndex(document);
  const current = sections[currentIndex] ?? null;
  const boxOpen = current !== null && box.openSectionId === current.id;
  const questions = boxOpen ? current.questions : [];
  // Une question supprimée pendant la lecture : on reste sur la suivante.
  const questionIndex = Math.min(box.questionIndex, Math.max(questions.length - 1, 0));
  const question = questions[questionIndex] ?? null;

  const complete = () => {
    if (!current) return;
    setBox(CLOSED);
    markRead(current.id);
  };

  return {
    visibleSections: sections.slice(0, currentIndex + 1),
    current,
    finished: document !== null && current === null,
    boxOpen,
    question,
    questionIndex,
    questionCount: questions.length,
    revealed: question !== null && box.revealedQuestionId === question.id,
    openBox: () => {
      if (!current) return;
      if (current.questions.length === 0) complete();
      else setBox({ openSectionId: current.id, questionIndex: 0, revealedQuestionId: null });
    },
    closeBox: () => setBox(CLOSED),
    reveal: () => {
      if (question) setBox((state) => ({ ...state, revealedQuestionId: question.id }));
    },
    answer: () => {
      if (!question || questionIndex + 1 >= questions.length) {
        complete();
        return;
      }
      setBox((state) => ({ ...state, questionIndex: questionIndex + 1, revealedQuestionId: null }));
    },
  };
}
