import { renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import type { CarlDb } from '@/db/types';
import {
  configureNotifications,
  ensureNotificationPermission,
  observeNotificationTaps,
  rescheduleReminders,
} from '@/features/reminders/notifications';
import { refreshReminders, useReminders } from '@/features/reminders/use-reminders';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;
const mockStopTaps = jest.fn();

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/features/reminders/notifications', () => ({
  configureNotifications: jest.fn(() => Promise.resolve()),
  ensureNotificationPermission: jest.fn(() => Promise.resolve(true)),
  rescheduleReminders: jest.fn(() => Promise.resolve(2)),
  observeNotificationTaps: jest.fn(() => mockStopTaps),
}));

type AppStateListener = (state: string) => void;

const mockRemoveAppState = jest.fn();
let addListener: jest.SpyInstance;

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
  addListener = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: mockRemoveAppState } as never);
});

afterEach(() => {
  addListener.mockRestore();
});

describe('useReminders', () => {
  it('asks permission, schedules, reschedules on return and opens Réviser on tap', async () => {
    const view = await renderHook(() => useReminders());

    await waitFor(() => expect(rescheduleReminders).toHaveBeenCalledTimes(1));
    expect(configureNotifications).toHaveBeenCalled();
    expect(ensureNotificationPermission).toHaveBeenCalled();
    expect(jest.mocked(rescheduleReminders).mock.calls[0][0]).toBe(mockDb);

    const onChange = addListener.mock.calls[0][1] as AppStateListener;
    onChange('background');
    onChange('active');
    await waitFor(() => expect(rescheduleReminders).toHaveBeenCalledTimes(2));

    jest.mocked(observeNotificationTaps).mock.calls[0][0]('/review');
    expect(mockRouter.navigate).toHaveBeenCalledWith('/review');

    await view.unmount();
    expect(mockRemoveAppState).toHaveBeenCalled();
    expect(mockStopTaps).toHaveBeenCalled();
  });

  it('still schedules when the setup fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.mocked(configureNotifications).mockRejectedValueOnce(new Error('canal'));

    await renderHook(() => useReminders());

    await waitFor(() => expect(rescheduleReminders).toHaveBeenCalled());
    expect(warn).toHaveBeenCalledWith('Notifications non configurées', expect.any(Error));
    warn.mockRestore();
  });
});

describe('refreshReminders', () => {
  it('never rejects', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.mocked(rescheduleReminders).mockRejectedValueOnce(new Error('plein'));

    await expect(refreshReminders()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('Rappels de révision non programmés', expect.any(Error));
    warn.mockRestore();
  });
});
