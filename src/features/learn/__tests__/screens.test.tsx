import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { listDocuments } from '@/db/repositories';
import { seedIfEmpty } from '@/db/seed';
import type { CarlDb } from '@/db/types';
import { LearnScreen, progressLabel } from '@/features/learn/learn-screen';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('progressLabel', () => {
  it('says « Lu » once the reminders run, and asks for them at the end of the reading', () => {
    expect(progressLabel({ readCount: 3, sectionCount: 3, remindersStarted: true })).toBe('Lu');
    expect(progressLabel({ readCount: 3, sectionCount: 3, remindersStarted: false })).toBe('Rappels à régler');
    expect(progressLabel({ readCount: 1, sectionCount: 3, remindersStarted: false })).toBe('1/3 lues');
    expect(progressLabel({ readCount: 0, sectionCount: 0, remindersStarted: false })).toBe('0/0 lues');
  });
});

describe('LearnScreen', () => {
  it('invites to import when there is no document', async () => {
    await renderWithTheme(<LearnScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Importer un texte' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/import');
  });

  it('lists documents and opens one', async () => {
    seedIfEmpty(mockDb, new Date());
    const [document] = listDocuments(mockDb);
    await renderWithTheme(<LearnScreen />);

    const row = screen.getByRole('button', { name: /Pourquoi on oublie/ });
    expect(row.props.accessibilityLabel).toContain('Exemple — 7 questions, 0/2 lues');
    await fireEvent.press(row);

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/document/[id]', params: { id: String(document.id) } });
  });

  it('deletes a document after confirmation on long press', async () => {
    seedIfEmpty(mockDb, new Date());
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderWithTheme(<LearnScreen />);

    await fireEvent(screen.getByRole('button', { name: /Pourquoi on oublie/ }), 'longPress');
    const buttons = alert.mock.calls[0][2] ?? [];
    await act(async () => buttons.find((button) => button.text === 'Supprimer')?.onPress?.());

    expect(listDocuments(mockDb)).toEqual([]);
    expect(await screen.findByText('Aucun document')).toBeTruthy();
  });
});
