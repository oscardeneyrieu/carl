import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { getReadingDocument, listDocuments, markSectionRead } from '@/db/repositories';
import { seedIfEmpty } from '@/db/seed';
import type { CarlDb } from '@/db/types';
import { HomeScreen } from '@/features/home/home-screen';
import { LearnScreen, progressLabel } from '@/features/learn/learn-screen';
import { dueMessage, ReviewScreen } from '@/features/review/review-screen';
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
  it('says « Lu » when every part is read', () => {
    expect(progressLabel({ readCount: 3, sectionCount: 3 })).toBe('Lu');
    expect(progressLabel({ readCount: 1, sectionCount: 3 })).toBe('1/3 lues');
    expect(progressLabel({ readCount: 0, sectionCount: 0 })).toBe('0/0 lues');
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

describe('ReviewScreen', () => {
  it('says nothing is due on an empty base', async () => {
    await renderWithTheme(<ReviewScreen />);
    expect(screen.getByText('Rien à réviser aujourd’hui')).toBeTruthy();
  });

  it('counts the questions due today', async () => {
    seedIfEmpty(mockDb, new Date());
    const [document] = listDocuments(mockDb);
    const firstPart = getReadingDocument(mockDb, document.id)!.sections[0];
    markSectionRead(mockDb, firstPart.id, new Date(Date.now() - 2 * 24 * 3600 * 1000));

    await renderWithTheme(<ReviewScreen />);

    expect(screen.getByText(`${firstPart.questions.length} à réviser`)).toBeTruthy();
  });

  it('words the message by count', () => {
    expect(dueMessage(0)).toMatch(/lendemain/);
    expect(dueMessage(1)).toMatch(/^1 question est prévue/);
    expect(dueMessage(4)).toMatch(/^4 questions sont prévues/);
  });
});

describe('HomeScreen', () => {
  it('points to Apprendre and to the gallery', async () => {
    await renderWithTheme(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ouvrir Apprendre' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Galerie des composants' }));

    expect(mockRouter.navigate).toHaveBeenCalledWith('/learn');
    expect(mockRouter.push).toHaveBeenCalledWith('/gallery');
  });
});
