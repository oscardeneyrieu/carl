import { router } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnswerBar, EmptyState, ProgressBar, QuestionCard, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import {
  getTopicDetail,
  listDocuments,
  listDueQuestions,
  nextReviewDate,
  recordReview,
  type DocumentSummary,
  type DueQuestion,
} from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { refreshReminders } from '@/features/reminders/use-reminders';
import { reminderBody } from '@/lib/reminders';
import { formatReviewDay } from '@/lib/time';
import { layout, spacing } from '@/theme';

import { RemindersList } from './reminders-list';
import { useReviewSession, type ReviewSession } from './use-review-session';

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: layout.screenPadding, gap: spacing.xl },
  questions: { flexGrow: 1, padding: layout.screenPadding, gap: spacing.xl },
});

interface ReviewOverview {
  due: DueQuestion[];
  next: Date | null;
  now: Date;
  documents: DocumentSummary[];
  /** Nom du sujet révisé seul (« Réviser ce sujet ») ; `null` : révision du jour, tous sujets. */
  topicName: string | null;
}

function readOverview(topicId: number | undefined): ReviewOverview {
  const db = getDb();
  const now = new Date();
  const next = nextReviewDate(db, now, { topicId });
  if (topicId === undefined) {
    return { due: listDueQuestions(db, now), next, now, documents: listDocuments(db), topicName: null };
  }
  const topic = getTopicDetail(db, topicId, now);
  return {
    due: topic ? listDueQuestions(db, now, { topicId }) : [],
    next,
    now,
    documents: [],
    topicName: topic?.name ?? 'Sujet introuvable',
  };
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Phrase de la prochaine révision, ou de l'absence de révision prévue. */
export function nextReviewSentence(next: Date | null, now: Date): string {
  if (!next)
    return 'Aucune révision n’est prévue : lis un document dans Apprendre, puis mets en place ses rappels ici.';
  return `Prochaine révision ${formatReviewDay(next, now)}.`;
}

/** « 8 sues, 4 à revoir, prochaine révision demain. » */
export function sessionSummary(known: number, unknown: number, next: Date | null, now: Date): string {
  const counts = `${plural(known, 'sue', 'sues')}, ${unknown} à revoir`;
  if (!next) return `${counts}. Plus aucune révision prévue.`;
  return `${counts}, prochaine révision ${formatReviewDay(next, now)}.`;
}

function progressLabel(topicName: string | null): string {
  return topicName ? `Révision : ${topicName}` : 'Révision du jour';
}

function QuestionStep({ session, label }: { session: ReviewSession; label: string }) {
  const { question } = session;
  if (!question) return null;
  return (
    <View style={styles.fill}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.questions}>
        <ProgressBar done={session.index} total={session.count} label={label} />
        <QuestionCard
          key={question.id}
          question={question.prompt}
          answer={question.answer}
          revealed={session.revealed}
          topicName={question.topicName}
          stepLabel={`Question ${session.index + 1} / ${session.count}`}
        />
      </ScrollView>
      <AnswerBar revealed={session.revealed} onReveal={session.reveal} onAnswer={session.answer} />
    </View>
  );
}

export interface ReviewScreenProps {
  /** Seulement les questions de ce sujet (ouvert depuis la page sujet). */
  topicId?: number;
}

/** Révision du jour : les questions dues, mélangées, avec la même mécanique que la lecture. */
export function ReviewScreen({ topicId }: ReviewScreenProps = {}) {
  const read = useCallback(() => readOverview(topicId), [topicId]);
  const { data: overview, refresh } = useFocusedQuery(read);
  const title = overview.topicName ?? 'Réviser';
  const record = useCallback(
    (questionId: number, result: 'known' | 'unknown') => recordReview(getDb(), questionId, result, new Date()),
    [],
  );
  const onFinish = useCallback(() => {
    refresh();
    void refreshReminders();
  }, [refresh]);
  const session = useReviewSession({ record, onFinish });

  if (session.status === 'running') {
    return (
      <>
        <ScreenHeader title={title} />
        <QuestionStep session={session} label={progressLabel(overview.topicName)} />
      </>
    );
  }

  const finish = () => {
    session.reset();
    refresh();
    if (overview.topicName !== null) router.back();
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title={title} />
      {session.status === 'finished' ? (
        <EmptyState
          icon="check"
          title="Séance terminée"
          message={sessionSummary(session.known, session.unknown, overview.next, overview.now)}
          actionLabel="Terminer"
          onAction={finish}
        />
      ) : overview.due.length > 0 ? (
        <EmptyState
          icon="review"
          tone="highlight"
          title={reminderBody(overview.due.length)}
          message="Dans le désordre. Une question sue revient de plus en plus tard ; une question ratée revient demain."
          actionLabel="Commencer la révision"
          onAction={() => session.start(overview.due)}
        />
      ) : (
        <EmptyState
          icon="review"
          title={overview.topicName ? 'Rien à réviser dans ce sujet' : 'Rien à réviser aujourd’hui'}
          message={nextReviewSentence(overview.next, overview.now)}
        />
      )}
      {session.status === 'finished' || overview.topicName !== null ? null : (
        <RemindersList documents={overview.documents} />
      )}
    </ScrollView>
  );
}
