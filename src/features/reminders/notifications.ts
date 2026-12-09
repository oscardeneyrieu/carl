import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { countDueQuestions, getSettings } from '@/db/repositories';
import type { CarlDb } from '@/db/types';
import { planReminders, reminderBody } from '@/lib/reminders';

/** Seule destination acceptée depuis une notification touchée. */
export const REVIEW_URL = '/review';
export const REMINDER_CHANNEL_ID = 'reminders';
export const REMINDER_TITLE = 'Révision du jour';

export type TestNotificationResult = 'sent' | 'denied' | 'unsupported';
/** undetermined : jamais demandée, ou refusée mais encore demandable. */
export type NotificationStatus = 'granted' | 'denied' | 'undetermined' | 'unsupported';

/** Affichage au premier plan et canal Android (requis avant la demande de permission d'Android 13). */
export async function configureNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (process.env.EXPO_OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Rappels de révision',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

export async function notificationStatus(): Promise<NotificationStatus> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  return current.canAskAgain ? 'undetermined' : 'denied';
}

export async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Demande la permission si elle n'a encore jamais été refusée définitivement. */
export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return current.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Remplace les rappels programmés : un par jour à l'heure des Réglages, sur la semaine
 * qui vient, avec le nombre de questions dues ce jour-là. Rien sans permission.
 * Rend le nombre de rappels programmés.
 */
export function rescheduleReminders(db: CarlDb, now: Date): Promise<number> {
  // Une reprogrammation à la fois : deux passages entremêlés (ouverture de l'app et fin
  // de séance, par exemple) annuleraient puis programmeraient chacun leur semaine en double.
  const run = rescheduleQueue.then(() => replaceWeekOfReminders(db, now));
  rescheduleQueue = run.catch(() => undefined);
  return run;
}

let rescheduleQueue: Promise<unknown> = Promise.resolve();

async function replaceWeekOfReminders(db: CarlDb, now: Date): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await hasNotificationPermission())) return 0;

  const { reminderTime } = getSettings(db);
  const plan = planReminders(now, reminderTime, (date) => countDueQuestions(db, date));
  for (const reminder of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: REMINDER_TITLE, body: reminderBody(reminder.count), data: { url: REVIEW_URL } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.date,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
  return plan.length;
}

/** Notification immédiate, pour vérifier que les rappels arrivent bien. */
export async function sendTestNotification(): Promise<TestNotificationResult> {
  if (!(await ensureNotificationPermission())) return 'denied';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: REMINDER_TITLE,
      body: 'Test réussi : les rappels de Carl arriveront comme celui-ci.',
      data: { url: REVIEW_URL },
    },
    trigger: null,
  });
  return 'sent';
}

/** Ouvre Réviser quand une notification de Carl est touchée (app fermée ou ouverte). */
export function observeNotificationTaps(open: (url: typeof REVIEW_URL) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (response?.notification.request.content.data?.url !== REVIEW_URL) return;
    open(REVIEW_URL);
    Notifications.clearLastNotificationResponse();
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
