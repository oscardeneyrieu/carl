import { fireEvent, screen } from '@testing-library/react-native';

import {
  createDocument,
  DEFAULT_REVIEW_SETTINGS,
  findOrCreateTopic,
  getReadingDocument,
  linkTopics,
  markSectionRead,
  startReminders,
} from '@/db/repositories';
import type { CarlDb } from '@/db/types';
import { ReviewScreen } from '@/features/review/review-screen';
import { TopicScreen } from '@/features/topic/topic-screen';
import { addDays } from '@/lib/time';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/features/reminders/use-reminders', () => ({ refreshReminders: jest.fn(() => Promise.resolve()) }));

const TWO_DAYS_AGO = addDays(new Date(), -2);

function addDocument(topicId: number, title: string, prompts: string[]): number {
  return createDocument(
    mockDb,
    {
      topicId,
      title,
      sourceType: 'text',
      granularity: 2,
      parts: [{ title: 'Partie', content: 'Texte', questions: prompts.map((prompt) => ({ prompt, answer: 'R' })) }],
    },
    TWO_DAYS_AGO,
  );
}

function readAndStart(documentId: number): void {
  const [section] = getReadingDocument(mockDb, documentId)!.sections;
  markSectionRead(mockDb, section.id, TWO_DAYS_AGO);
  startReminders(mockDb, documentId, DEFAULT_REVIEW_SETTINGS, TWO_DAYS_AGO);
}

/** « Mémoire » (deux documents, l'un lu et dû) relié à « Sommeil » (un document lu et dû). */
function seedTopics(): { memoryId: number; sleepId: number } {
  const memory = findOrCreateTopic(mockDb, 'Mémoire', TWO_DAYS_AGO);
  const sleep = findOrCreateTopic(mockDb, 'Sommeil', TWO_DAYS_AGO);
  readAndStart(addDocument(memory.id, 'Oubli', ['Qu’est-ce que l’oubli ?', 'Pourquoi espacer ?']));
  addDocument(memory.id, 'Rappel', ['Q3']);
  readAndStart(addDocument(sleep.id, 'Cycles', ['Combien de cycles par nuit ?']));
  linkTopics(mockDb, memory.id, ['Sommeil']);
  return { memoryId: memory.id, sleepId: sleep.id };
}

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('TopicScreen', () => {
  it('says when the topic does not exist', async () => {
    await renderWithTheme(<TopicScreen topicId={42} />);

    expect(screen.getByText('Sujet introuvable')).toBeTruthy();
  });

  it('lists the documents of the topic with their reading progress', async () => {
    const { memoryId } = seedTopics();
    await renderWithTheme(<TopicScreen topicId={memoryId} />);

    expect(screen.getByText(/2 documents · 3 questions/)).toBeTruthy();
    expect(screen.getByText('Oubli')).toBeTruthy();
    expect(screen.getByText('Rappel')).toBeTruthy();
    expect(screen.queryByText('Cycles')).toBeNull();
    expect(screen.getByText('Lu')).toBeTruthy();
    expect(screen.getByText('0/1 lues')).toBeTruthy();

    await fireEvent.press(screen.getByText('Rappel'));

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/document/[id]', params: { id: expect.any(String) } });
  });

  it('opens a linked topic', async () => {
    const { memoryId, sleepId } = seedTopics();
    await renderWithTheme(<TopicScreen topicId={memoryId} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Sujet Sommeil' }));

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: String(sleepId) } });
  });

  it('starts a review of this topic only when something is due', async () => {
    const { memoryId } = seedTopics();
    await renderWithTheme(<TopicScreen topicId={memoryId} />);

    expect(screen.getByText('2 questions à réviser aujourd’hui')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Réviser ce sujet' }));

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/topic/review/[id]', params: { id: String(memoryId) } });
  });

  it('disables the review when nothing is due', async () => {
    const memory = findOrCreateTopic(mockDb, 'Mémoire', TWO_DAYS_AGO);
    addDocument(memory.id, 'Rappel', ['Q']);
    await renderWithTheme(<TopicScreen topicId={memory.id} />);

    expect(screen.getByText('Rien à réviser dans ce sujet aujourd’hui.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Réviser ce sujet' })).toBeDisabled();
  });
});

describe('ReviewScreen for one topic', () => {
  it('only asks the questions of that topic, then goes back', async () => {
    const { memoryId } = seedTopics();
    await renderWithTheme(<ReviewScreen topicId={memoryId} />);

    expect(screen.getByText('2 questions à réviser aujourd’hui')).toBeTruthy();
    expect(screen.queryByText('Rappels en cours')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer la révision' }));

    for (let i = 0; i < 2; i++) {
      expect(screen.queryByText('Combien de cycles par nuit ?')).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: /Voir la réponse/ }));
      await fireEvent.press(screen.getByRole('button', { name: /Je savais/ }));
    }

    expect(screen.getByText('Séance terminée')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));

    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('says when the topic has nothing due', async () => {
    const memory = findOrCreateTopic(mockDb, 'Mémoire', TWO_DAYS_AGO);
    addDocument(memory.id, 'Rappel', ['Q']);
    await renderWithTheme(<ReviewScreen topicId={memory.id} />);

    expect(screen.getByText('Rien à réviser dans ce sujet')).toBeTruthy();
  });
});
