import { useState } from 'react';

import type { ReadingDocument, ReadingQuestion, ReadingSection } from '@/db/repositories';

export type ReadingPhase = 'text' | 'questions' | 'finished';

interface Position {
  sectionIndex: number;
  phase: ReadingPhase;
  questionIndex: number;
  /** Question dont la réponse est affichée : une autre question repart masquée. */
  revealedQuestionId: number | null;
}

export interface ReadingSession {
  phase: ReadingPhase;
  section: ReadingSection | null;
  sectionIndex: number;
  sectionCount: number;
  question: ReadingQuestion | null;
  questionIndex: number;
  questionCount: number;
  revealed: boolean;
  startQuestions: () => void;
  reveal: () => void;
  answer: () => void;
  restart: () => void;
}

/** Reprend à la première partie non lue ; document entièrement lu → écran de fin. */
export function initialPosition(document: ReadingDocument | null): Position {
  const firstUnread = document?.sections.findIndex((section) => !section.read) ?? -1;
  if (firstUnread === -1) return { sectionIndex: 0, phase: 'finished', questionIndex: 0, revealedQuestionId: null };
  return { sectionIndex: firstUnread, phase: 'text', questionIndex: 0, revealedQuestionId: null };
}

/**
 * Déroulé de la lecture : texte d'une partie, puis ses questions une à une.
 * Quand la dernière question d'une partie reçoit une réponse, `markRead` la planifie
 * (étape 1, révision le lendemain) et on passe à la partie suivante.
 */
export function useReadingSession(
  document: ReadingDocument | null,
  markRead: (sectionId: number) => void,
): ReadingSession {
  const [position, setPosition] = useState<Position>(() => initialPosition(document));

  const sections = document?.sections ?? [];
  const sectionIndex = Math.min(position.sectionIndex, Math.max(sections.length - 1, 0));
  const section = sections[sectionIndex] ?? null;
  const questions = section?.questions ?? [];
  // Une question supprimée pendant la séance : on reste sur la suivante.
  const questionIndex = Math.min(position.questionIndex, Math.max(questions.length - 1, 0));
  // Dernière question supprimée : on revient au texte, dont le bouton termine la partie.
  const phase: ReadingPhase = !section
    ? 'finished'
    : position.phase === 'questions' && questions.length === 0
      ? 'text'
      : position.phase;
  const question = phase === 'questions' ? (questions[questionIndex] ?? null) : null;

  const completeSection = () => {
    if (!section) return;
    markRead(section.id);
    const next = sectionIndex + 1;
    setPosition(
      next < sections.length
        ? { sectionIndex: next, phase: 'text', questionIndex: 0, revealedQuestionId: null }
        : { sectionIndex, phase: 'finished', questionIndex: 0, revealedQuestionId: null },
    );
  };

  const startQuestions = () => {
    if (questions.length === 0) {
      completeSection();
      return;
    }
    setPosition({ sectionIndex, phase: 'questions', questionIndex: 0, revealedQuestionId: null });
  };

  const answer = () => {
    if (questionIndex + 1 >= questions.length) {
      completeSection();
      return;
    }
    setPosition({ sectionIndex, phase: 'questions', questionIndex: questionIndex + 1, revealedQuestionId: null });
  };

  return {
    phase,
    section,
    sectionIndex,
    sectionCount: sections.length,
    question,
    questionIndex,
    questionCount: questions.length,
    revealed: question !== null && position.revealedQuestionId === question.id,
    startQuestions,
    reveal: () => {
      if (question) setPosition((current) => ({ ...current, revealedQuestionId: question.id }));
    },
    answer,
    restart: () => setPosition({ sectionIndex: 0, phase: 'text', questionIndex: 0, revealedQuestionId: null }),
  };
}
