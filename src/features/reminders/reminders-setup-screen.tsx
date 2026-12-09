import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, EmptyState, ScreenHeader, StepSlider } from '@/components/ui';
import { getDb } from '@/db/client';
import { DEFAULT_REVIEW_SETTINGS, getDocumentReminders, startReminders } from '@/db/repositories';
import {
  describePlan,
  FREQUENCY_OPTIONS,
  optionIndex,
  RECURRENCE_OPTIONS,
  SESSION_CAP_OPTIONS,
} from '@/lib/review-plan-options';
import { layout, spacing } from '@/theme';

import { refreshReminders } from './use-reminders';

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xxl },
  intro: { gap: spacing.xs },
  sliders: { gap: spacing.xxl },
  actions: { gap: spacing.md },
});

export interface RemindersSetupScreenProps {
  documentId: number;
}

/**
 * Fin de la première lecture : trois curseurs pour les rappels du document (questions par
 * séance, fréquence, récurrence). Rouvrable depuis le document pour changer les réglages.
 */
export function RemindersSetupScreen({ documentId }: RemindersSetupScreenProps) {
  const [document] = useState(() => getDocumentReminders(getDb(), documentId));
  const initial = document?.remindersStartedAt ? document : DEFAULT_REVIEW_SETTINGS;
  const [capIndex, setCapIndex] = useState(() => optionIndex(SESSION_CAP_OPTIONS, initial.sessionCap));
  const [frequencyIndex, setFrequencyIndex] = useState(() => optionIndex(FREQUENCY_OPTIONS, initial.intervalScale));
  const [recurrenceIndex, setRecurrenceIndex] = useState(() => optionIndex(RECURRENCE_OPTIONS, initial.masteryStep));
  const [error, setError] = useState<string | null>(null);

  if (!document) {
    return (
      <View style={styles.content}>
        <ScreenHeader title="Rappels" />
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

  const settings = {
    sessionCap: SESSION_CAP_OPTIONS[capIndex].value,
    intervalScale: FREQUENCY_OPTIONS[frequencyIndex].value,
    masteryStep: RECURRENCE_OPTIONS[recurrenceIndex].value,
  };
  const alreadyStarted = document.remindersStartedAt !== null;

  const save = () => {
    try {
      startReminders(getDb(), documentId, settings, new Date());
    } catch {
      setError('Enregistrement impossible sur le téléphone. Réessaie.');
      return;
    }
    void refreshReminders();
    router.back();
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title="Rappels" />
      <View style={styles.intro}>
        <AppText variant="caption" tone="secondary">
          {alreadyStarted ? 'Rappels de' : 'Mettre en place les rappels de'}
        </AppText>
        <AppText variant="title" accessibilityRole="header">
          {document.title}
        </AppText>
      </View>
      <View style={styles.sliders}>
        <StepSlider label="Questions par séance" stops={SESSION_CAP_OPTIONS} index={capIndex} onChange={setCapIndex} />
        <StepSlider label="Fréquence" stops={FREQUENCY_OPTIONS} index={frequencyIndex} onChange={setFrequencyIndex} />
        <StepSlider label="Récurrence" stops={RECURRENCE_OPTIONS} index={recurrenceIndex} onChange={setRecurrenceIndex} />
      </View>
      <AppText tone="secondary" accessibilityLiveRegion="polite">
        {describePlan(settings)}
      </AppText>
      <View style={styles.actions}>
        {error ? (
          <AppText selectable accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}
        <Button
          title={alreadyStarted ? 'Enregistrer les réglages' : 'Mettre en place les rappels'}
          size="lg"
          icon="check"
          onPress={save}
        />
        {alreadyStarted ? (
          <AppText variant="caption" tone="secondary">
            Les dates déjà prévues changent à la prochaine réponse.
          </AppText>
        ) : null}
      </View>
    </ScrollView>
  );
}
