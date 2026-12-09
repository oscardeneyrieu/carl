import { useRef, useState } from 'react';

import type { DueQuestion } from '@/db/repositories';
import type { ReviewResult } from '@/lib/scheduler';
import { shuffle as defaultShuffle } from '@/lib/shuffle';

export type ReviewStatus = 'idle' | 'running' | 'finished';

interface SessionState {
  /** Questions de la séance, figées et mélangées au départ ; `null` hors séance. */
  queue: readonly DueQuestion[] | null;
  index: number;
  revealedQuestionId: number | null;
  known: number;
  unknown: number;
}

const IDLE: SessionState = { queue: null, index: 0, revealedQuestionId: null, known: 0, unknown: 0 };

export interface ReviewSessionOptions {
  /** Enregistre la réponse (étape et date suivantes, journal). */
  record: (questionId: number, result: ReviewResult) => void;
  /** Après la dernière réponse de la séance (reprogrammer les rappels…). */
  onFinish?: () => void;
  shuffle?: (questions: readonly DueQuestion[]) => DueQuestion[];
}

export interface ReviewSession {
  status: ReviewStatus;
  question: DueQuestion | null;
  index: number;
  count: number;
  revealed: boolean;
  known: number;
  unknown: number;
  start: (due: readonly DueQuestion[]) => void;
  reveal: () => void;
  answer: (result: ReviewResult) => void;
  reset: () => void;
}

/**
 * Séance de révision : les questions dues sont mélangées une fois au départ, puis
 * posées une à une. Une question ratée n'est pas reposée : elle revient demain.
 */
export function useReviewSession({ record, onFinish, shuffle = defaultShuffle }: ReviewSessionOptions): ReviewSession {
  const [state, setState] = useState<SessionState>(IDLE);
  // Dernière question répondue : deux appuis dans la même image ne l'enregistrent qu'une fois.
  const answeredId = useRef<number | null>(null);

  const queue = state.queue ?? [];
  const status: ReviewStatus = state.queue === null ? 'idle' : state.index >= queue.length ? 'finished' : 'running';
  const question = status === 'running' ? queue[state.index] : null;
  const revealed = question !== null && state.revealedQuestionId === question.id;

  const answer = (result: ReviewResult) => {
    if (!question || !revealed || answeredId.current === question.id) return;
    answeredId.current = question.id;
    record(question.id, result);
    setState((current) => ({
      ...current,
      index: current.index + 1,
      revealedQuestionId: null,
      known: current.known + (result === 'known' ? 1 : 0),
      unknown: current.unknown + (result === 'unknown' ? 1 : 0),
    }));
    if (state.index + 1 >= queue.length) onFinish?.();
  };

  return {
    status,
    question,
    index: state.index,
    count: queue.length,
    revealed,
    known: state.known,
    unknown: state.unknown,
    start: (due) => {
      if (due.length === 0) return;
      answeredId.current = null;
      setState({ ...IDLE, queue: shuffle(due) });
    },
    reveal: () => {
      if (question) setState((current) => ({ ...current, revealedQuestionId: question.id }));
    },
    answer,
    reset: () => {
      answeredId.current = null;
      setState(IDLE);
    },
  };
}
