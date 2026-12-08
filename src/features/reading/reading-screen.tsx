import { router } from 'expo-router';
import { useCallback } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { MarkdownView } from '@/components/reading/markdown-view';
import { AnswerBar, AppText, Button, EmptyState, ProgressBar, QuestionCard, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { deleteQuestion, getReadingDocument, markSectionRead, type ReadingQuestion } from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { layout, spacing } from '@/theme';

import { useReadingSession, type ReadingSession } from './use-reading-session';

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    padding: layout.screenPadding,
    gap: spacing.xl,
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
  },
  intro: { gap: spacing.xs },
  questions: { flexGrow: 1, padding: layout.screenPadding, gap: spacing.xl },
});

export interface ReadingScreenProps {
  documentId: number;
}

function questionsButtonLabel(count: number): string {
  if (count === 0) return 'Partie suivante';
  return count === 1 ? 'Passer à la question' : `Passer aux ${count} questions`;
}

function TextPhase({ session, topicName }: { session: ReadingSession; topicName: string }) {
  const section = session.section;
  if (!section) return null;
  return (
    <ScrollView key={section.id} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={styles.intro}>
        <AppText variant="caption" tone="secondary">
          {topicName} — partie {session.sectionIndex + 1} sur {session.sectionCount}
        </AppText>
        <AppText variant="readingTitle" accessibilityRole="header">
          {section.title}
        </AppText>
      </View>
      <MarkdownView markdown={section.content} />
      <Button
        title={questionsButtonLabel(section.questions.length)}
        size="lg"
        icon="chevronRight"
        onPress={session.startQuestions}
      />
    </ScrollView>
  );
}

function QuestionsPhase({
  session,
  onQuestionActions,
}: {
  session: ReadingSession;
  onQuestionActions: (question: ReadingQuestion) => void;
}) {
  const { question, section } = session;
  if (!question || !section) return null;
  return (
    <View style={styles.fill}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.questions}>
        <ProgressBar done={session.questionIndex} total={session.questionCount} label={`Questions de « ${section.title} »`} />
        <QuestionCard
          key={question.id}
          question={question.prompt}
          answer={question.answer}
          revealed={session.revealed}
          topicName={section.title}
          stepLabel={`Question ${session.questionIndex + 1} / ${session.questionCount}`}
          onLongPress={() => onQuestionActions(question)}
        />
      </ScrollView>
      <AnswerBar revealed={session.revealed} onReveal={session.reveal} onAnswer={session.answer} />
    </View>
  );
}

export function ReadingScreen({ documentId }: ReadingScreenProps) {
  const read = useCallback(() => getReadingDocument(getDb(), documentId), [documentId]);
  const { data: document, refresh } = useFocusedQuery(read);
  const markRead = useCallback((sectionId: number) => markSectionRead(getDb(), sectionId, new Date()), []);
  const session = useReadingSession(document, markRead);

  if (!document) {
    return (
      <View style={styles.content}>
        <ScreenHeader title="Lecture" />
        <EmptyState
          icon="learn"
          title="Document introuvable"
          message="Il a peut-être été supprimé."
          actionLabel="Retour"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const confirmDelete = (question: ReadingQuestion) => {
    Alert.alert('Supprimer cette question ?', question.prompt, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          deleteQuestion(getDb(), question.id);
          refresh();
        },
      },
    ]);
  };

  const questionActions = (question: ReadingQuestion) => {
    Alert.alert('Question', question.prompt, [
      {
        text: 'Modifier',
        onPress: () => router.push({ pathname: '/question/[id]', params: { id: String(question.id) } }),
      },
      { text: 'Supprimer', style: 'destructive', onPress: () => confirmDelete(question) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  if (session.phase === 'finished') {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <ScreenHeader title="Lecture" />
        <EmptyState
          icon="check"
          title="Document lu"
          message={`« ${document.title} » : ses questions reviennent dans Réviser à partir de demain.`}
          actionLabel="Retour à Apprendre"
          onAction={() => router.back()}
        />
        <Button title="Relire depuis le début" variant="ghost" onPress={session.restart} />
      </ScrollView>
    );
  }

  return (
    <>
      <ScreenHeader title={`Partie ${session.sectionIndex + 1}/${session.sectionCount}`} />
      {session.phase === 'text' ? (
        <TextPhase session={session} topicName={document.topicName} />
      ) : (
        <QuestionsPhase session={session} onQuestionActions={questionActions} />
      )}
    </>
  );
}
