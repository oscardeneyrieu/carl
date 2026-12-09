import { router } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Alert,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';

import { MarkdownView } from '@/components/reading/markdown-view';
import { AnswerBar, AppText, EmptyState, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import {
  deleteQuestion,
  getReadingDocument,
  markSectionRead,
  type ReadingDocument,
  type ReadingQuestion,
} from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { refreshReminders } from '@/features/reminders/use-reminders';
import { layout, spacing } from '@/theme';

import { QuestionBox } from './question-box';
import { useReadingSession, type ReadingSession } from './use-reading-session';

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    padding: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.xxl,
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
  },
  intro: { gap: spacing.xs },
  section: { gap: spacing.lg },
});

export interface ReadingScreenProps {
  documentId: number;
}

/** Les rappels se règlent dans Réviser : la fin de lecture y mène. */
function EndOfReading({ remindersStarted }: { remindersStarted: boolean }) {
  return (
    <EmptyState
      icon="check"
      title="Document lu"
      message={
        remindersStarted
          ? 'Ses questions reviennent dans Réviser, au rythme choisi. Tu peux le changer depuis Réviser.'
          : 'Dernière étape, dans Réviser : choisis combien de questions reviennent, à quel rythme et pendant combien de temps.'
      }
      actionLabel={remindersStarted ? 'Aller dans Réviser' : 'Régler les rappels dans Réviser'}
      onAction={() => router.navigate('/review')}
    />
  );
}

/** À la reprise d'une lecture entamée : la première partie non lue, à amener en haut de l'écran. */
function resumeTarget(document: ReadingDocument | null): number | null {
  const sections = document?.sections ?? [];
  const index = sections.findIndex((section) => !section.read);
  return index > 0 ? sections[index].id : null;
}

/** Ouvre le menu d'une question (appui long) : modifier ou supprimer. */
function useQuestionActions(refresh: () => void) {
  return useCallback(
    (question: ReadingQuestion) => {
      const confirmDelete = () =>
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
      Alert.alert('Question', question.prompt, [
        {
          text: 'Modifier',
          onPress: () => router.push({ pathname: '/question/[id]', params: { id: String(question.id) } }),
        },
        { text: 'Supprimer', style: 'destructive', onPress: confirmDelete },
        { text: 'Annuler', style: 'cancel' },
      ]);
    },
    [refresh],
  );
}

interface SectionsProps {
  session: ReadingSession;
  onSectionLayout: (sectionId: number, event: LayoutChangeEvent) => void;
  onQuestionActions: (question: ReadingQuestion) => void;
}

function Sections({ session, onSectionLayout, onQuestionActions }: SectionsProps) {
  return session.visibleSections.map((section) => {
    const isCurrent = section.id === session.current?.id;
    return (
      <View key={section.id} style={styles.section} onLayout={(event) => onSectionLayout(section.id, event)}>
        <AppText variant="readingTitle" accessibilityRole="header">
          {section.title}
        </AppText>
        <MarkdownView markdown={section.content} />
        <QuestionBox
          mode={!isCurrent ? 'done' : session.boxOpen ? 'open' : 'closed'}
          sectionTitle={section.title}
          questionCount={section.questions.length}
          question={isCurrent ? session.question : null}
          questionIndex={session.questionIndex}
          revealed={session.revealed}
          onOpen={session.openBox}
          onClose={session.closeBox}
          onQuestionActions={onQuestionActions}
        />
      </View>
    );
  });
}

/**
 * Première lecture d'un document, en un seul fil : chaque partie se termine par son encadré
 * de questions ; la suivante apparaît une fois l'encadré fait. Reprend à la première partie non lue.
 */
export function ReadingScreen({ documentId }: ReadingScreenProps) {
  const read = useCallback(() => getReadingDocument(getDb(), documentId), [documentId]);
  const { data: document, refresh } = useFocusedQuery(read);
  const scroll = useRef<ScrollViewInstance>(null);
  // Partie à amener en haut de l'écran dès qu'elle est mesurée : la reprise, puis chaque nouvelle partie.
  const scrollTarget = useRef<number | null>(resumeTarget(document));

  const markRead = useCallback(
    (sectionId: number) => {
      markSectionRead(getDb(), sectionId, new Date());
      const next = document?.sections.find((section) => !section.read && section.id !== sectionId) ?? null;
      scrollTarget.current = next?.id ?? null;
      AccessibilityInfo.announceForAccessibility(next ? `Partie suivante : ${next.title}` : 'Document lu.');
      refresh();
      if (document?.remindersStarted) void refreshReminders();
    },
    [document, refresh],
  );
  const session = useReadingSession(document, markRead);
  const questionActions = useQuestionActions(refresh);

  const onSectionLayout = useCallback((sectionId: number, event: LayoutChangeEvent) => {
    if (scrollTarget.current !== sectionId) return;
    scrollTarget.current = null;
    scroll.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: true });
  }, []);

  // L'encadré ouvert est en bas du fil : à son ouverture et à chaque question, on le ramène en entier
  // au-dessus de la barre de réponse, une fois sa hauteur connue. Sa fiche ne grandit plus au retournement,
  // et on ne lutte pas contre une relecture plus haut.
  const { boxOpen, questionIndex, questionCount } = session;
  const scrollToBox = useRef(false);
  useLayoutEffect(() => {
    scrollToBox.current = boxOpen;
  }, [boxOpen, questionIndex]);
  const onContentSizeChange = useCallback(() => {
    if (!scrollToBox.current) return;
    scrollToBox.current = false;
    scroll.current?.scrollToEnd({ animated: true });
  }, []);

  // Chaque nouvelle question de l'encadré est annoncée au lecteur d'écran.
  useEffect(() => {
    if (boxOpen && questionCount > 0) {
      AccessibilityInfo.announceForAccessibility(`Question ${questionIndex + 1} sur ${questionCount}`);
    }
  }, [boxOpen, questionIndex, questionCount]);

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

  const readCount = document.sections.filter((section) => section.read).length;

  return (
    <View style={styles.fill}>
      <ScreenHeader title={`${readCount}/${document.sections.length} parties lues`} />
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        onContentSizeChange={onContentSizeChange}
      >
        <View style={styles.intro}>
          <AppText variant="caption" tone="secondary">
            {document.topicName}
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            {document.title}
          </AppText>
        </View>
        <Sections session={session} onSectionLayout={onSectionLayout} onQuestionActions={questionActions} />
        {session.finished ? <EndOfReading remindersStarted={document.remindersStarted} /> : null}
      </ScrollView>
      {session.boxOpen ? (
        <AnswerBar revealed={session.revealed} onReveal={session.reveal} onAnswer={session.answer} respectBottomInset />
      ) : null}
    </View>
  );
}
