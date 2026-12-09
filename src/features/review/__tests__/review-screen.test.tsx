import { fireEvent, screen } from '@testing-library/react-native';

import {
  DEFAULT_REVIEW_SETTINGS,
  getReadingDocument,
  listDocuments,
  markSectionRead,
  startReminders,
} from '@/db/repositories';
import { reviewLogs, reviewStates } from '@/db/schema';
import { seedIfEmpty } from '@/db/seed';
import type { CarlDb } from '@/db/types';
import { refreshReminders } from '@/features/reminders/use-reminders';
import { splitReminderDocuments } from '@/features/review/reminders-list';
import { nextReviewSentence, ReviewScreen, sessionSummary } from '@/features/review/review-screen';
import { addDays } from '@/lib/time';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/features/reminders/use-reminders', () => ({ refreshReminders: jest.fn(() => Promise.resolve()) }));

/** Lit la première partie du document d'exemple il y a deux jours : ses questions sont dues. */
function readFirstPartTwoDaysAgo(): number {
  seedIfEmpty(mockDb, new Date());
  const [document] = listDocuments(mockDb);
  const firstPart = getReadingDocument(mockDb, document.id)!.sections[0];
  markSectionRead(mockDb, firstPart.id, addDays(new Date(), -2));
  startReminders(mockDb, document.id, DEFAULT_REVIEW_SETTINGS, addDays(new Date(), -2));
  return firstPart.questions.length;
}

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('ReviewScreen', () => {
  it('says nothing is planned on an empty base', async () => {
    await renderWithTheme(<ReviewScreen />);

    expect(screen.getByText('Rien à réviser aujourd’hui')).toBeTruthy();
    expect(screen.getByText(/Aucune révision n’est prévue/)).toBeTruthy();
  });

  it('gives the next review date when nothing is due yet', async () => {
    seedIfEmpty(mockDb, new Date());
    const [document] = listDocuments(mockDb);
    markSectionRead(mockDb, getReadingDocument(mockDb, document.id)!.sections[0].id, new Date());
    startReminders(mockDb, document.id, DEFAULT_REVIEW_SETTINGS, new Date());

    await renderWithTheme(<ReviewScreen />);

    expect(screen.getByText('Prochaine révision demain.')).toBeTruthy();
  });

  it('lists a read document whose reminders are still to set, and opens their setup', async () => {
    seedIfEmpty(mockDb, new Date());
    const [document] = listDocuments(mockDb);
    for (const section of getReadingDocument(mockDb, document.id)!.sections)
      markSectionRead(mockDb, section.id, new Date());

    await renderWithTheme(<ReviewScreen />);

    expect(screen.getByRole('header', { name: 'Rappels à mettre en place' })).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Rappels en cours' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${document.title}.*À régler$`) }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/reminders/[id]', params: { id: String(document.id) } });
  });

  it('lists documents whose reminders run, to change them', async () => {
    seedIfEmpty(mockDb, new Date());
    const [document] = listDocuments(mockDb);
    startReminders(mockDb, document.id, DEFAULT_REVIEW_SETTINGS, new Date());

    await renderWithTheme(<ReviewScreen />);

    expect(screen.queryByRole('header', { name: 'Rappels à mettre en place' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${document.title}.*Modifier$`) }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/reminders/[id]', params: { id: String(document.id) } });
  });

  it('hides the reminders lists while nothing has been read', async () => {
    seedIfEmpty(mockDb, new Date());
    await renderWithTheme(<ReviewScreen />);

    expect(screen.queryByRole('header', { name: 'Rappels à mettre en place' })).toBeNull();
    expect(screen.queryByRole('header', { name: 'Rappels en cours' })).toBeNull();
  });

  it('runs a session over every due question and sums it up', async () => {
    const count = readFirstPartTwoDaysAgo();
    await renderWithTheme(<ReviewScreen />);
    expect(screen.getByText(`${count} questions à réviser aujourd’hui`)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Commencer la révision' }));
    for (let i = 0; i < count; i += 1) {
      expect(screen.getByText(`Question ${i + 1} / ${count}`)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Voir la réponse' }));
      await fireEvent.press(screen.getByRole('button', { name: i === 0 ? 'Je ne savais pas' : 'Je savais' }));
    }

    expect(screen.getByText('Séance terminée')).toBeTruthy();
    expect(screen.getByText(`${count - 1} sues, 1 à revoir, prochaine révision demain.`)).toBeTruthy();
    expect(mockDb.select().from(reviewLogs).all()).toHaveLength(count);
    const steps = mockDb
      .select()
      .from(reviewStates)
      .all()
      .map((state) => state.step);
    expect(steps.filter((step) => step === 2)).toHaveLength(count - 1);
    expect(refreshReminders).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));
    expect(screen.getByText('Rien à réviser aujourd’hui')).toBeTruthy();
  });
});

describe('summaries', () => {
  const now = new Date(2026, 11, 9, 8);

  it('words the end of a session', () => {
    expect(sessionSummary(1, 0, addDays(now, 1), now)).toBe('1 sue, 0 à revoir, prochaine révision demain.');
    expect(sessionSummary(3, 2, new Date(2026, 11, 17), now)).toBe(
      '3 sues, 2 à revoir, prochaine révision le jeudi 17 décembre.',
    );
    expect(sessionSummary(2, 0, null, now)).toBe('2 sues, 0 à revoir. Plus aucune révision prévue.');
  });

  it('words the next review', () => {
    expect(nextReviewSentence(addDays(now, 1), now)).toBe('Prochaine révision demain.');
  });
});

describe('splitReminderDocuments', () => {
  const doc = (id: number, readCount: number, sectionCount: number, remindersStarted: boolean) => ({
    id,
    title: `Doc ${id}`,
    topicName: 'Sujet',
    sectionCount,
    readCount,
    questionCount: 3,
    remindersStarted,
  });

  it('separates read documents waiting for reminders from those already running', () => {
    const { pending, running } = splitReminderDocuments([
      doc(1, 2, 2, false),
      doc(2, 1, 2, false),
      doc(3, 2, 2, true),
      doc(4, 0, 0, false),
    ]);

    expect(pending.map((d) => d.id)).toEqual([1]);
    expect(running.map((d) => d.id)).toEqual([3]);
  });
});
