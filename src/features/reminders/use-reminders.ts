import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/db/client';

import {
  configureNotifications,
  ensureNotificationPermission,
  observeNotificationTaps,
  rescheduleReminders,
} from './notifications';

/** Reprogramme les rappels quotidiens ; un échec n'empêche pas l'app de fonctionner. */
export function refreshReminders(): Promise<void> {
  return rescheduleReminders(getDb(), new Date()).then(
    () => undefined,
    (error: unknown) => console.warn('Rappels de révision non programmés', error),
  );
}

/**
 * À monter une fois la base prête : demande la permission au premier lancement,
 * reprogramme les rappels à chaque ouverture et ouvre Réviser depuis une notification.
 */
export function useReminders(): void {
  useEffect(() => {
    configureNotifications()
      .then(ensureNotificationPermission)
      .catch((error: unknown) => console.warn('Notifications non configurées', error))
      .finally(refreshReminders);

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshReminders();
    });
    const stopTaps = observeNotificationTaps((url) => router.navigate(url));
    return () => {
      appState.remove();
      stopTaps();
    };
  }, []);
}
