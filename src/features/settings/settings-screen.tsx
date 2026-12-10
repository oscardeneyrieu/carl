import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceGroup, ScreenHeader, type ChoiceOption } from '@/components/ui';
import { getDb } from '@/db/client';
import { addDemoLibrary, DEMO_LIBRARY_SIZE } from '@/db/demo-library';
import { getSettings, updateSettings, type SettingsUpdate } from '@/db/repositories';
import type { Granularity, Settings, ThemeSetting } from '@/db/schema';
import {
  notificationStatus,
  sendTestNotification,
  type NotificationStatus,
  type TestNotificationResult,
} from '@/features/reminders/notifications';
import { refreshReminders } from '@/features/reminders/use-reminders';
import { GRANULARITY_OPTIONS } from '@/lib/granularity';
import { layout, spacing, useTheme } from '@/theme';

import { ReminderTimeField } from './reminder-time-field';

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xxl, paddingBottom: spacing.xxxl },
  section: { gap: spacing.sm },
});

const THEME_OPTIONS: readonly ChoiceOption<ThemeSetting>[] = [
  { value: 'system', label: 'Comme le téléphone' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

const GRANULARITY_CHOICES: readonly ChoiceOption<Granularity>[] = GRANULARITY_OPTIONS;

/** Phrase sous l'heure du rappel selon la permission du téléphone. */
export function permissionNote(status: NotificationStatus | null): string | null {
  switch (status) {
    case 'denied':
      return 'Les notifications de Carl sont refusées : aucun rappel n’arrivera. Autorise-les dans les réglages du téléphone.';
    case 'undetermined':
      return 'Les notifications ne sont pas encore autorisées. « Tester la notification » te les demandera.';
    case 'unsupported':
      return 'Pas de notifications dans la version web : les rappels arrivent sur le téléphone.';
    default:
      return null;
  }
}

/** Ce que contient la bibliothèque de test. */
const DEMO_LIBRARY_DESCRIPTION = `${DEMO_LIBRARY_SIZE.documents} documents dans ${DEMO_LIBRARY_SIZE.topics} sujets reliés, à divers stades : de quoi voir le réseau se ramifier. Un nouvel appui ajoute seulement ceux qui manquent.`;

/** Phrase après « Ajouter des documents de test ». */
export function demoLibraryMessage(added: number): string {
  if (added === 0) return 'Les documents de test sont déjà là.';
  const plural = added > 1 ? 's' : '';
  return `${added} document${plural} de test ajouté${plural} : retrouve-les sur l’Accueil.`;
}

export function testResultMessage(result: TestNotificationResult): string {
  if (result === 'sent')
    return 'Notification envoyée. Si rien n’apparaît, vérifie les notifications du téléphone pour Carl.';
  if (result === 'denied')
    return 'Notifications refusées : autorise-les pour Carl dans les réglages du téléphone, puis réessaie.';
  return 'La version web ne peut pas envoyer de notification : teste depuis le téléphone.';
}

function useNotificationStatus(): [NotificationStatus | null, () => void] {
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    notificationStatus()
      .then((next) => {
        if (active) setStatus(next);
      })
      .catch(() => {
        if (active) setStatus(null);
      });
    return () => {
      active = false;
    };
  }, [version]);
  // Au retour des réglages du téléphone, la permission a pu changer.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setVersion((current) => current + 1);
    });
    return () => subscription.remove();
  }, []);
  return [status, () => setVersion((current) => current + 1)];
}

/** Réglages : heure du rappel, granularité par défaut, thème, test de notification, documents de test. */
export function SettingsScreen() {
  const { setPreference } = useTheme();
  const [settings, setSettings] = useState<Settings>(() => getSettings(getDb()));
  const [status, recheckStatus] = useNotificationStatus();
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [demoMessage, setDemoMessage] = useState<string | null>(null);
  const note = permissionNote(status);

  const save = (update: SettingsUpdate) => setSettings(updateSettings(getDb(), update));

  const changeReminderTime = (reminderTime: string) => {
    save({ reminderTime });
    void refreshReminders();
  };

  const changeTheme = (theme: ThemeSetting) => {
    save({ theme });
    setPreference(theme);
  };

  const addDemoDocuments = () => {
    try {
      setDemoMessage(demoLibraryMessage(addDemoLibrary(getDb(), new Date())));
      void refreshReminders();
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      setDemoMessage(`Les documents de test n’ont pas pu être ajoutés : ${detail}`);
    }
  };

  const testNotification = async () => {
    setTesting(true);
    try {
      setTestMessage(testResultMessage(await sendTestNotification()));
      recheckStatus();
      void refreshReminders();
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      setTestMessage(`La notification n’a pas pu être envoyée : ${detail}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title="Réglages" />

      <View style={styles.section}>
        <AppText variant="headline" accessibilityRole="header">
          Rappel quotidien
        </AppText>
        <AppText tone="secondary">Chaque jour à cette heure, s’il y a des questions à réviser.</AppText>
        <ReminderTimeField value={settings.reminderTime} onChange={changeReminderTime} />
        {note ? <AppText tone="secondary">{note}</AppText> : null}
      </View>

      <ChoiceGroup
        label="Questions par partie"
        options={GRANULARITY_CHOICES}
        value={settings.defaultGranularity}
        onChange={(defaultGranularity) => save({ defaultGranularity })}
      />

      <ChoiceGroup label="Thème" options={THEME_OPTIONS} value={settings.theme} onChange={changeTheme} />

      <View style={styles.section}>
        <AppText variant="headline" accessibilityRole="header">
          Notifications
        </AppText>
        <Button
          title="Tester la notification"
          variant="outline"
          icon="flag"
          loading={testing}
          onPress={() => void testNotification()}
        />
        {testMessage ? (
          <AppText accessibilityLiveRegion="polite" selectable>
            {testMessage}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="headline" accessibilityRole="header">
          Documents de test
        </AppText>
        <AppText tone="secondary">{DEMO_LIBRARY_DESCRIPTION}</AppText>
        <Button title="Ajouter des documents de test" variant="outline" icon="add" onPress={addDemoDocuments} />
        {demoMessage ? (
          <AppText accessibilityLiveRegion="polite" selectable>
            {demoMessage}
          </AppText>
        ) : null}
      </View>

      <Button title="Galerie des composants" variant="ghost" onPress={() => router.push('/gallery')} />
    </ScrollView>
  );
}
