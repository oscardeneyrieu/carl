import { useCallback } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { EmptyState, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { countDueQuestions } from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { layout, spacing } from '@/theme';

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
});

export function dueMessage(count: number): string {
  if (count === 0) return 'Les questions des parties lues reviennent ici le lendemain, puis de plus en plus espacées.';
  const questions = count === 1 ? '1 question est prévue' : `${count} questions sont prévues`;
  return `${questions} pour aujourd’hui. La séance de révision arrive avec la prochaine version.`;
}

/** Réviser provisoire : compte les questions dues en attendant la séance de révision. */
export function ReviewScreen() {
  const read = useCallback(() => countDueQuestions(getDb(), new Date()), []);
  const { data: due } = useFocusedQuery(read);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title="Réviser" />
      <EmptyState
        icon="review"
        title={due === 0 ? 'Rien à réviser aujourd’hui' : `${due} à réviser`}
        message={dueMessage(due)}
      />
    </ScrollView>
  );
}
