import { router } from 'expo-router';
import { useCallback } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { EmptyState, ListItem, ListSection, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { deleteDocument, listDocuments, type DocumentSummary } from '@/db/repositories';
import { useFocusedQuery } from '@/db/use-focused-query';
import { layout, spacing } from '@/theme';

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
});

/** « 2/5 lues » (parties) ou « Lu » : l’avancement, en mots. */
export function progressLabel(
  document: Pick<DocumentSummary, 'readCount' | 'sectionCount' | 'remindersStarted'>,
): string {
  if (document.remindersStarted) return 'Lu';
  if (document.sectionCount > 0 && document.readCount >= document.sectionCount) return 'Rappels à régler';
  return `${document.readCount}/${document.sectionCount} lues`;
}

function questionsLabel(count: number): string {
  return count === 1 ? '1 question' : `${count} questions`;
}

export function LearnScreen() {
  const read = useCallback(() => listDocuments(getDb()), []);
  const { data: documents, refresh } = useFocusedQuery(read);

  const confirmDelete = (document: DocumentSummary) => {
    Alert.alert('Supprimer ce document ?', `« ${document.title} » et ses questions seront effacés.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          deleteDocument(getDb(), document.id);
          refresh();
        },
      },
    ]);
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title="Apprendre" />
      {documents.length === 0 ? (
        <EmptyState
          icon="learn"
          title="Aucun document"
          message="Importe un texte : Carl le découpe en parties et prépare les questions."
          actionLabel="Importer un texte"
          onAction={() => router.navigate('/import')}
        />
      ) : (
        <ListSection>
          {documents.map((document) => (
            <ListItem
              key={document.id}
              title={document.title}
              subtitle={`${document.topicName} — ${questionsLabel(document.questionCount)}`}
              value={progressLabel(document)}
              accessibilityHint="Ouvre la lecture. Appui long pour supprimer."
              onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(document.id) } })}
              onLongPress={() => confirmDelete(document)}
            />
          ))}
        </ListSection>
      )}
    </ScrollView>
  );
}
