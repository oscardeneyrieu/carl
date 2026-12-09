import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';

import { getSettings, listDocuments } from '@/db/repositories';
import type { CarlDb } from '@/db/types';
import { notificationStatus, sendTestNotification } from '@/features/reminders/notifications';
import { refreshReminders } from '@/features/reminders/use-reminders';
import { ReminderTimeDialogField } from '@/features/settings/reminder-time-dialog';
import {
  demoLibraryMessage,
  permissionNote,
  SettingsScreen,
  testResultMessage,
} from '@/features/settings/settings-screen';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';
import { useTheme } from '@/theme';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/features/reminders/use-reminders', () => ({ refreshReminders: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/reminders/notifications', () => ({
  notificationStatus: jest.fn(() => Promise.resolve('granted')),
  sendTestNotification: jest.fn(() => Promise.resolve('sent')),
}));
jest.mock('@react-native-community/datetimepicker', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: ({ value, onChange }: { value: Date; onChange: (event: unknown, date?: Date) => void }) => (
      <Text accessibilityRole="button" onPress={() => onChange({ type: 'set' }, new Date(2026, 0, 1, 19, 45))}>
        {`Heure ${value.getHours()}:${value.getMinutes()}`}
      </Text>
    ),
    DateTimePickerAndroid: { open: jest.fn() },
  };
});

/** Affiche le mode réellement appliqué par le thème, à côté des Réglages. */
function SchemeProbe() {
  const { scheme } = useTheme();
  return (
    <>
      <Text>{`Mode ${scheme}`}</Text>
      <SettingsScreen />
    </>
  );
}

type AppStateListener = (state: string) => void;
let appStateSpy: jest.SpiedFunction<typeof AppState.addEventListener>;

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
  appStateSpy = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
});

afterEach(() => {
  appStateSpy.mockRestore();
});

describe('SettingsScreen', () => {
  it('saves the reminder time picked on iOS and reschedules the reminders', async () => {
    await renderWithTheme(<SettingsScreen />);

    await fireEvent.press(screen.getByText('Heure 8:0'));

    expect(getSettings(mockDb).reminderTime).toBe('19:45');
    expect(refreshReminders).toHaveBeenCalled();
    expect(screen.getByText('Heure 19:45')).toBeTruthy();
  });

  it('saves the default granularity with its explanation', async () => {
    await renderWithTheme(<SettingsScreen />);
    expect(screen.getByText(/3 à 4 questions par partie/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Expert' }));

    expect(getSettings(mockDb).defaultGranularity).toBe(3);
    expect(screen.getByRole('radio', { name: 'Expert' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByText(/5 à 7 questions par partie/)).toBeTruthy();
  });

  it('applies and saves the theme', async () => {
    await renderWithTheme(<SchemeProbe />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Sombre' }));

    expect(getSettings(mockDb).theme).toBe('dark');
    expect(screen.getByText('Mode dark')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Sombre' }).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('sends a test notification and reports the outcome', async () => {
    await renderWithTheme(<SettingsScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Tester la notification' }));

    expect(sendTestNotification).toHaveBeenCalled();
    expect(await screen.findByText(/Notification envoyée/)).toBeTruthy();
  });

  it('explains a failed test', async () => {
    jest.mocked(sendTestNotification).mockRejectedValueOnce(new Error('canal absent'));
    await renderWithTheme(<SettingsScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Tester la notification' }));

    expect(await screen.findByText('La notification n’a pas pu être envoyée : canal absent')).toBeTruthy();
  });

  it('adds the test documents once, then says they are already there', async () => {
    await renderWithTheme(<SettingsScreen />);
    const button = screen.getByRole('button', { name: 'Ajouter des documents de test' });

    await fireEvent.press(button);
    const added = listDocuments(mockDb).length;

    expect(added).toBeGreaterThan(10);
    expect(screen.getByText(demoLibraryMessage(added))).toBeTruthy();
    expect(refreshReminders).toHaveBeenCalled();

    await fireEvent.press(button);

    expect(listDocuments(mockDb)).toHaveLength(added);
    expect(screen.getByText('Les documents de test sont déjà là.')).toBeTruthy();
  });

  it('warns when notifications are refused', async () => {
    jest.mocked(notificationStatus).mockResolvedValueOnce('denied');
    await renderWithTheme(<SettingsScreen />);

    await waitFor(() => expect(screen.getByText(/aucun rappel n’arrivera/)).toBeTruthy());
  });

  it('checks the permission again when coming back to the app', async () => {
    jest.mocked(notificationStatus).mockResolvedValueOnce('denied');
    await renderWithTheme(<SettingsScreen />);
    await waitFor(() => expect(screen.getByText(/aucun rappel n’arrivera/)).toBeTruthy());

    const onChange = appStateSpy.mock.calls[0][1] as AppStateListener;
    await act(() => onChange('active'));

    await waitFor(() => expect(screen.queryByText(/aucun rappel n’arrivera/)).toBeNull());
  });
});

describe('ReminderTimeDialogField (Android)', () => {
  it('opens the native dialog and keeps only a confirmed time', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<ReminderTimeDialogField value="08:00" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Heure du rappel, 08:00' }));
    const options = jest.mocked(DateTimePickerAndroid.open).mock.calls[0][0];
    options.onChange?.({ type: 'dismissed' } as never, new Date(2026, 0, 1, 6, 0));
    options.onChange?.({ type: 'set' } as never, new Date(2026, 0, 1, 6, 30));

    expect(options).toMatchObject({ mode: 'time', is24Hour: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('06:30');
  });
});

describe('messages', () => {
  it('words every permission state and test result', () => {
    expect(permissionNote('granted')).toBeNull();
    expect(permissionNote(null)).toBeNull();
    expect(permissionNote('undetermined')).toMatch(/pas encore autorisées/);
    expect(permissionNote('unsupported')).toMatch(/version web/);
    expect(testResultMessage('denied')).toMatch(/refusées/);
    expect(testResultMessage('unsupported')).toMatch(/version web/);
    expect(demoLibraryMessage(1)).toBe('1 document de test ajouté : retrouve-les sur l’Accueil.');
    expect(demoLibraryMessage(16)).toMatch(/^16 documents de test ajoutés/);
  });
});
