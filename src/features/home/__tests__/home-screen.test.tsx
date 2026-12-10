import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Text } from 'react-native';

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
import { dueLabel } from '@/features/home/due-badge';
import { documentAccessibilityLabel } from '@/features/home/graph-labels';
import { GraphLockProvider, useGraphLockState } from '@/features/home/graph-lock';
import { HomeScreen, lockAnnouncement } from '@/features/home/home-screen';
import { addDays } from '@/lib/time';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

let mockDb: CarlDb;

/** L'en-tête natif est simulé en rendant son action de droite dans l'écran. */
jest.mock('expo-router', () => ({
  ...jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock,
  Stack: {
    Screen: ({ options }: { options: { headerRight?: () => ReactNode } }) => options.headerRight?.() ?? null,
  },
}));
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
/** Le dessin Skia n'a pas de rendu en test : les libellés et les zones à toucher suffisent. */
jest.mock('@/features/home/graph-canvas', () => ({ GraphCanvas: () => null }));

const TWO_DAYS_AGO = addDays(new Date(), -2);

/** L'Accueil sous le verrou du navigateur d'onglets, avec l'état du glissement entre sections. */
function LockedHome() {
  const lock = useGraphLockState();
  return (
    <GraphLockProvider value={lock}>
      <Text>{lock.homeSwipeEnabled ? 'glissement : oui' : 'glissement : non'}</Text>
      <HomeScreen />
    </GraphLockProvider>
  );
}

/** Deux sujets liés ; « Oubli » a été lu il y a deux jours : ses deux questions sont dues. */
function seedNetwork(): void {
  const memory = findOrCreateTopic(mockDb, 'Mémoire', TWO_DAYS_AGO);
  const sleep = findOrCreateTopic(mockDb, 'Sommeil', TWO_DAYS_AGO);
  const forgetting = createDocument(
    mockDb,
    {
      topicId: memory.id,
      title: 'Oubli',
      sourceType: 'text',
      granularity: 2,
      parts: [
        {
          title: 'Courbe',
          content: 'A',
          questions: [
            { prompt: 'Q1', answer: 'R1' },
            { prompt: 'Q2', answer: 'R2' },
          ],
        },
      ],
    },
    TWO_DAYS_AGO,
  );
  createDocument(
    mockDb,
    {
      topicId: sleep.id,
      title: 'Cycles',
      sourceType: 'text',
      granularity: 2,
      parts: [{ title: 'Phases', content: 'B', questions: [{ prompt: 'Q3', answer: 'R3' }] }],
    },
    TWO_DAYS_AGO,
  );
  linkTopics(mockDb, sleep.id, ['Mémoire']);
  const [section] = getReadingDocument(mockDb, forgetting)!.sections;
  markSectionRead(mockDb, section.id, TWO_DAYS_AGO);
  startReminders(mockDb, forgetting, DEFAULT_REVIEW_SETTINGS, TWO_DAYS_AGO);
}

/** Le graphe attend sa taille avant de se dessiner. */
async function layOutGraph(): Promise<void> {
  await fireEvent(screen.getByTestId('synapse-graph'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 700 } },
  });
}

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('HomeScreen', () => {
  it('invites to import when the network is empty', async () => {
    await renderWithTheme(<HomeScreen />);

    expect(screen.getByText('Ton réseau est vide')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /à réviser/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Importer un document' }));

    expect(mockRouter.navigate).toHaveBeenCalledWith('/import');
  });

  it('leaves Réglages to the menu bar: no gear on the graph', async () => {
    seedNetwork();
    await renderWithTheme(<HomeScreen />);

    expect(screen.queryByRole('button', { name: 'Réglages' })).toBeNull();
  });

  it('shows what is due and leads to the review', async () => {
    seedNetwork();
    await renderWithTheme(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: dueLabel(2) }));

    expect(mockRouter.navigate).toHaveBeenCalledWith('/review');
  });

  it('opens a document from its neuron and a topic from its name', async () => {
    seedNetwork();
    await renderWithTheme(<HomeScreen />);
    await layOutGraph();

    await fireEvent.press(screen.getByRole('button', { name: /^Oubli, 2 questions, 0 % maîtrisées, 2 à réviser$/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sujet Sommeil' }));

    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/document/[id]', params: { id: expect.any(String) } });
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: expect.any(String) } });
  });

  it('keeps « Recentrer » on top of the graph', async () => {
    seedNetwork();
    await renderWithTheme(<HomeScreen />);
    await layOutGraph();

    await fireEvent.press(screen.getByRole('button', { name: 'Recentrer le graphe' }));

    expect(screen.getByRole('button', { name: 'Recentrer le graphe' })).toBeTruthy();
  });

  it('locks the graph so the finger can slide between sections, then unlocks it', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    seedNetwork();
    await renderWithTheme(<LockedHome />);
    await layOutGraph();
    expect(screen.getByText('glissement : non')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Verrouiller le graphe' }));

    expect(screen.getByText('glissement : oui')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Déverrouiller le graphe', selected: true })).toBeTruthy();
    expect(announce).toHaveBeenLastCalledWith(lockAnnouncement(true));

    await fireEvent.press(screen.getByRole('button', { name: 'Déverrouiller le graphe' }));

    expect(screen.getByText('glissement : non')).toBeTruthy();
  });

  it('lets the finger slide between sections when there is no graph', async () => {
    await renderWithTheme(<LockedHome />);

    expect(screen.getByText('glissement : oui')).toBeTruthy();
  });
});

describe('documentAccessibilityLabel', () => {
  it('reads the title, the questions, the mastery and what is due', () => {
    const base = { id: 1, topicId: 1, x: 0, y: 0, r: 12 };

    expect(documentAccessibilityLabel({ ...base, title: 'Oubli', questionCount: 1, mastery: 1, dueCount: 0 })).toBe(
      'Oubli, 1 question, 100 % maîtrisées',
    );
    expect(documentAccessibilityLabel({ ...base, title: 'Rappel', questionCount: 4, mastery: 0.25, dueCount: 3 })).toBe(
      'Rappel, 4 questions, 25 % maîtrisées, 3 à réviser',
    );
  });
});
