import { router } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ListItem,
  ListSection,
  ProgressBar,
  ScreenHeader,
  TopicChip,
  TopicMark,
} from '@/components/ui';
import { getDb } from '@/db/client';
import { getTopicDetail } from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { progressLabel } from '@/features/learn/learn-screen';
import { reminderBody } from '@/lib/reminders';
import { layout, spacing } from '@/theme';

const MARK_SIZE = 28;

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  section: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

export interface TopicScreenProps {
  topicId: number;
}

function documentsLabel(count: number): string {
  return count === 1 ? '1 document' : `${count} documents`;
}

function questionsLabel(count: number): string {
  return count === 1 ? '1 question' : `${count} questions`;
}

const openDocument = (id: number) => router.push({ pathname: '/document/[id]', params: { id: String(id) } });

/** Page d'un sujet : ses documents et leur avancement, ses sujets liés, « Réviser ce sujet ». */
export function TopicScreen({ topicId }: TopicScreenProps) {
  const read = useCallback(() => getTopicDetail(getDb(), topicId, new Date()), [topicId]);
  const { data: topic } = useFocusedQuery(read);

  if (!topic) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <ScreenHeader title="Sujet" />
        <EmptyState icon="home" title="Sujet introuvable" message="Il a peut-être été supprimé avec ses documents." />
      </ScrollView>
    );
  }

  const sectionCount = topic.documents.reduce((sum, document) => sum + document.sectionCount, 0);
  const readCount = topic.documents.reduce((sum, document) => sum + document.readCount, 0);
  const questionCount = topic.documents.reduce((sum, document) => sum + document.questionCount, 0);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title={topic.name} />

      <View style={styles.identity} accessible>
        <TopicMark pattern={topic.pattern} size={MARK_SIZE} />
        <AppText tone="secondary">
          {documentsLabel(topic.documents.length)} · {questionsLabel(questionCount)}
        </AppText>
      </View>

      <ProgressBar done={readCount} total={sectionCount} label="Parties lues" />

      <View style={styles.section}>
        <Button
          title="Réviser ce sujet"
          icon="review"
          variant="action"
          disabled={topic.dueCount === 0}
          accessibilityHint="Lance une séance avec les questions dues de ce sujet."
          onPress={() => router.push({ pathname: '/topic/review/[id]', params: { id: String(topic.id) } })}
        />
        <AppText tone="secondary">
          {topic.dueCount > 0 ? reminderBody(topic.dueCount) : 'Rien à réviser dans ce sujet aujourd’hui.'}
        </AppText>
      </View>

      {topic.linked.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="headline" accessibilityRole="header">
            Sujets liés
          </AppText>
          <View style={styles.chips}>
            {topic.linked.map((linked) => (
              <TopicChip
                key={linked.id}
                name={linked.name}
                pattern={linked.pattern}
                onPress={() => router.push({ pathname: '/topic/[id]', params: { id: String(linked.id) } })}
              />
            ))}
          </View>
        </View>
      ) : null}

      <AppText variant="headline" accessibilityRole="header">
        Documents
      </AppText>
      <ListSection>
        {topic.documents.map((document) => (
          <ListItem
            key={document.id}
            title={document.title}
            subtitle={questionsLabel(document.questionCount)}
            value={progressLabel(document)}
            accessibilityHint="Ouvre la lecture."
            onPress={() => openDocument(document.id)}
          />
        ))}
      </ListSection>
    </ScrollView>
  );
}
