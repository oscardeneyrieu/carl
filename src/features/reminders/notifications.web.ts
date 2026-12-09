/** Web : pas de notifications locales. Mêmes fonctions, sans effet. */
import type { CarlDb } from '@/db/types';

export const REVIEW_URL = '/review';
export const REMINDER_CHANNEL_ID = 'reminders';
export const REMINDER_TITLE = 'Révision du jour';

export type TestNotificationResult = 'sent' | 'denied' | 'unsupported';
export type NotificationStatus = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function configureNotifications(): Promise<void> {}

export async function notificationStatus(): Promise<NotificationStatus> {
  return 'unsupported';
}

export async function hasNotificationPermission(): Promise<boolean> {
  return false;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  return false;
}

export async function rescheduleReminders(_db: CarlDb, _now: Date): Promise<number> {
  return 0;
}

export async function sendTestNotification(): Promise<TestNotificationResult> {
  return 'unsupported';
}

export function observeNotificationTaps(_open: (url: typeof REVIEW_URL) => void): () => void {
  return () => undefined;
}
