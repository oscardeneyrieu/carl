import { fireEvent, screen } from '@testing-library/react-native';

import {
  DEFAULT_REVIEW_SETTINGS,
  getDocumentReminders,
  getReadingDocument,
  listDocuments,
  markSectionRead,
  startReminders,
} from '@/db/repositories';
import { reviewStates } from '@/db/schema';
import { seedIfEmpty } from '@/db/seed';
import type { CarlDb } from '@/db/types';
import { RemindersSetupScreen } from '@/features/reminders/reminders-setup-screen';
import { refreshReminders } from '@/features/reminders/use-reminders';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/features/reminders/use-reminders', () => ({ refreshReminders: jest.fn(() => Promise.resolve()) }));

/** Le document d'exemple, lu en entier. */
function readSeedDocument(): number {
  seedIfEmpty(mockDb, new Date());
  const id = listDocuments(mockDb)[0].id;
  for (const section of getReadingDocument(mockDb, id)!.sections) markSectionRead(mockDb, section.id, new Date());
  return id;
}

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('RemindersSetupScreen', () => {
  it('starts with all questions, normal frequency, up to one year', async () => {
    const id = readSeedDocument();
    await renderWithTheme(<RemindersSetupScreen documentId={id} />);

    expect(screen.getByRole('adjustable', { name: 'Questions par séance' }).props.accessibilityValue).toMatchObject({
      text: 'Toutes les questions dues',
    });
    expect(screen.getByRole('adjustable', { name: 'Fréquence' }).props.accessibilityValue).toMatchObject({ text: 'Normale' });
    expect(screen.getByRole('adjustable', { name: 'Récurrence' }).props.accessibilityValue).toMatchObject({ text: 'Jusqu’à 1 an' });
    expect(screen.getByText(/^Si tu sais à chaque fois : demain, puis 7 j/)).toBeTruthy();
  });

  it('saves the chosen sliders and plans the questions', async () => {
    const id = readSeedDocument();
    await renderWithTheme(<RemindersSetupScreen documentId={id} />);

    await fireEvent.press(screen.getByLabelText('Questions par séance : 5 questions par séance'));
    await fireEvent.press(screen.getByLabelText('Fréquence : Très espacée'));
    await fireEvent.press(screen.getByLabelText('Récurrence : Toujours, une fois par an'));
    expect(screen.getByText(/dans 2 j, puis 14 j.*toujours\./)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Mettre en place les rappels' }));

    expect(getDocumentReminders(mockDb, id)).toMatchObject({ sessionCap: 5, intervalScale: 2, masteryStep: null });
    expect(mockDb.select().from(reviewStates).all().every((state) => state.step === 1)).toBe(true);
    expect(refreshReminders).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('moves a slider one stop with the screen reader', async () => {
    const id = readSeedDocument();
    await renderWithTheme(<RemindersSetupScreen documentId={id} />);
    const frequency = screen.getByRole('adjustable', { name: 'Fréquence' });

    await fireEvent(frequency, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });

    expect(screen.getByRole('adjustable', { name: 'Fréquence' }).props.accessibilityValue).toMatchObject({ text: 'Serrée' });
  });

  it('reopens with the current settings to change them', async () => {
    const id = readSeedDocument();
    startReminders(mockDb, id, { ...DEFAULT_REVIEW_SETTINGS, sessionCap: 10 }, new Date());
    await renderWithTheme(<RemindersSetupScreen documentId={id} />);

    expect(screen.getByRole('adjustable', { name: 'Questions par séance' }).props.accessibilityValue).toMatchObject({
      text: '10 questions par séance',
    });
    await fireEvent.press(screen.getByLabelText('Questions par séance : 3 questions par séance'));
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer les réglages' }));

    expect(getDocumentReminders(mockDb, id)?.sessionCap).toBe(3);
  });

  it('handles a missing document', async () => {
    await renderWithTheme(<RemindersSetupScreen documentId={0} />);
    expect(screen.getByText('Document introuvable')).toBeTruthy();
  });
});
