import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, EmptyState, ScreenHeader } from '@/components/ui';
import { getDb } from '@/db/client';
import { getQuestion, updateQuestion } from '@/db/repositories';
import { borders, createThemedStyles, fontFamilies, layout, spacing, typeScale, useTheme } from '@/theme';

const FIELD_MIN_HEIGHT = 96;

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
  field: { gap: spacing.sm },
  input: {
    ...typeScale.body,
    fontFamily: fontFamilies.reading,
    borderWidth: borders.rule,
    padding: spacing.md,
    minHeight: FIELD_MIN_HEIGHT,
    textAlignVertical: 'top',
  },
  actions: { gap: spacing.md },
});

const useInputStyles = createThemedStyles((c) => ({
  input: { borderColor: c.text, color: c.text, backgroundColor: c.background },
}));

export interface QuestionEditScreenProps {
  questionId: number;
}

/** Modale « Modifier la question » ouverte par un appui long sur une carte. */
export function QuestionEditScreen({ questionId }: QuestionEditScreenProps) {
  const { colors } = useTheme();
  const inputStyles = useInputStyles();
  const [original] = useState(() => getQuestion(getDb(), questionId));
  const [prompt, setPrompt] = useState(original?.prompt ?? '');
  const [answer, setAnswer] = useState(original?.answer ?? '');

  if (!original) {
    return (
      <View style={styles.content}>
        <ScreenHeader title="Question" />
        <EmptyState
          icon="pencil"
          title="Question introuvable"
          message="Elle a peut-être été supprimée."
          actionLabel="Fermer"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const canSave = prompt.trim().length > 0 && answer.trim().length > 0;
  const save = () => {
    updateQuestion(getDb(), questionId, { prompt: prompt.trim(), answer: answer.trim() });
    router.back();
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
      <ScreenHeader title="Modifier" />
      <View style={styles.field}>
        <AppText variant="headline" nativeID="edit-prompt-label">
          Question
        </AppText>
        <TextInput
          accessibilityLabelledBy="edit-prompt-label"
          accessibilityLabel="Question"
          value={prompt}
          onChangeText={setPrompt}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, inputStyles.input]}
          multiline
          autoFocus
        />
      </View>
      <View style={styles.field}>
        <AppText variant="headline" nativeID="edit-answer-label">
          Réponse
        </AppText>
        <TextInput
          accessibilityLabelledBy="edit-answer-label"
          accessibilityLabel="Réponse"
          value={answer}
          onChangeText={setAnswer}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, inputStyles.input]}
          multiline
        />
      </View>
      {canSave ? null : (
        <AppText tone="secondary" accessibilityLiveRegion="polite">
          La question et la réponse ne peuvent pas être vides.
        </AppText>
      )}
      <View style={styles.actions}>
        <Button title="Enregistrer" size="lg" icon="check" disabled={!canSave} onPress={save} />
        <Button title="Annuler" variant="outline" icon="close" onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}
