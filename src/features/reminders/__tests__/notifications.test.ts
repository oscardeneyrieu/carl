import * as Notifications from 'expo-notifications';

import {
  createDocument,
  DEFAULT_REVIEW_SETTINGS,
  findOrCreateTopic,
  getReadingDocument,
  markSectionRead,
  startReminders,
  updateSettings,
} from '@/db/repositories';
import type { CarlDb } from '@/db/types';
import {
  configureNotifications,
  ensureNotificationPermission,
  notificationStatus,
  observeNotificationTaps,
  rescheduleReminders,
  REVIEW_URL,
  sendTestNotification,
} from '@/features/reminders/notifications';
import { createTestDb } from '@/test-utils/test-db';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mocked = jest.mocked(Notifications);

function permission(granted: boolean, canAskAgain = true) {
  return { granted, canAskAgain, status: granted ? 'granted' : 'undetermined', expires: 'never' } as never;
}

function tapResponse(url: unknown) {
  return { notification: { request: { content: { data: { url } } } } } as never;
}

/** Deux questions lues le 9 décembre à 7 h : dues le 10 à 7 h. */
function seedDue(db: CarlDb, now: Date) {
  const topic = findOrCreateTopic(db, 'Sujet', now);
  const id = createDocument(
    db,
    {
      topicId: topic.id,
      title: 'Doc',
      sourceType: 'text',
      granularity: 2,
      parts: [{ title: 'P', content: 'T', questions: [{ prompt: 'Q1', answer: 'R1' }, { prompt: 'Q2', answer: 'R2' }] }],
    },
    now,
  );
  markSectionRead(db, getReadingDocument(db, id)!.sections[0].id, now);
  startReminders(db, id, DEFAULT_REVIEW_SETTINGS, now);
}

const NOW = new Date(2026, 11, 9, 7, 0);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('configureNotifications', () => {
  it('shows reminders while the app is open', async () => {
    await configureNotifications();

    const handler = mocked.setNotificationHandler.mock.calls[0][0];
    await expect(handler?.handleNotification({} as never)).resolves.toMatchObject({ shouldShowBanner: true });
  });
});

describe('ensureNotificationPermission', () => {
  it('asks only when it still can', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(true));
    await expect(ensureNotificationPermission()).resolves.toBe(true);

    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false, false));
    await expect(ensureNotificationPermission()).resolves.toBe(false);
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();

    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false));
    mocked.requestPermissionsAsync.mockResolvedValueOnce(permission(true));
    await expect(ensureNotificationPermission()).resolves.toBe(true);
  });
});

describe('notificationStatus', () => {
  it('tells granted, denied for good, or still askable', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(true));
    await expect(notificationStatus()).resolves.toBe('granted');
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false, false));
    await expect(notificationStatus()).resolves.toBe('denied');
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false));
    await expect(notificationStatus()).resolves.toBe('undetermined');
  });
});

describe('rescheduleReminders', () => {
  it('replaces the reminders with one per day that has questions due', async () => {
    const db = createTestDb();
    seedDue(db, NOW);
    updateSettings(db, { reminderTime: '19:30' });
    mocked.getPermissionsAsync.mockResolvedValue(permission(true));

    const count = await rescheduleReminders(db, NOW);

    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(count).toBe(REMINDER_DAYS_WITH_DUE);
    expect(mocked.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, {
      content: { title: 'Révision du jour', body: '2 questions à réviser aujourd’hui', data: { url: REVIEW_URL } },
      trigger: { type: 'date', date: new Date(2026, 11, 10, 19, 30), channelId: 'reminders' },
    });
  });

  it('runs overlapping reschedules one after the other, so no reminder is doubled', async () => {
    const db = createTestDb();
    seedDue(db, NOW);
    mocked.getPermissionsAsync.mockResolvedValue(permission(true));
    const events: string[] = [];
    mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => {
      events.push('cancel');
    });
    mocked.scheduleNotificationAsync.mockImplementation(async () => {
      events.push('schedule');
      return 'id';
    });

    await Promise.all([rescheduleReminders(db, NOW), rescheduleReminders(db, NOW)]);

    const batch = ['cancel', ...Array<string>(REMINDER_DAYS_WITH_DUE).fill('schedule')];
    expect(events).toEqual([...batch, ...batch]);
  });

  it('keeps working after a failed reschedule', async () => {
    const db = createTestDb();
    seedDue(db, NOW);
    mocked.getPermissionsAsync.mockResolvedValue(permission(true));
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('indisponible'));

    await expect(rescheduleReminders(db, NOW)).rejects.toThrow('indisponible');
    await expect(rescheduleReminders(db, NOW)).resolves.toBe(REMINDER_DAYS_WITH_DUE);
  });

  it('only cancels when notifications are not allowed', async () => {
    const db = createTestDb();
    seedDue(db, NOW);
    mocked.getPermissionsAsync.mockResolvedValue(permission(false));

    await expect(rescheduleReminders(db, NOW)).resolves.toBe(0);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

/** Le 9 à 19 h 30 rien n'est dû ; du 10 au 15, les 2 questions le sont : 6 rappels. */
const REMINDER_DAYS_WITH_DUE = 6;

describe('sendTestNotification', () => {
  it('sends an immediate notification once allowed', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(true));

    await expect(sendTestNotification()).resolves.toBe('sent');
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ trigger: null }));
  });

  it('reports a refusal', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce(permission(false, false));

    await expect(sendTestNotification()).resolves.toBe('denied');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('observeNotificationTaps', () => {
  it('opens Réviser for a tapped reminder, at launch or later', () => {
    const open = jest.fn();
    const remove = jest.fn();
    mocked.getLastNotificationResponse.mockReturnValueOnce(tapResponse(REVIEW_URL));
    mocked.addNotificationResponseReceivedListener.mockReturnValueOnce({ remove } as never);

    const stop = observeNotificationTaps(open);
    const listener = mocked.addNotificationResponseReceivedListener.mock.calls[0][0];
    listener(tapResponse(REVIEW_URL));
    stop();

    expect(open).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledWith(REVIEW_URL);
    expect(mocked.clearLastNotificationResponse).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
  });

  it('ignores any other destination', () => {
    const open = jest.fn();
    mocked.getLastNotificationResponse.mockReturnValueOnce(tapResponse('https://exemple.com'));

    observeNotificationTaps(open);

    expect(open).not.toHaveBeenCalled();
  });
});
