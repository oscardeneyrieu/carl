import { act, fireEvent, screen } from '@testing-library/react-native';

import { getReadingDocument } from '@/db/repositories';
import type { CarlDb } from '@/db/types';
import { ImportScreen, sizeSummary } from '@/features/import/import-screen';
import { generateChunk } from '@/lib/api';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

import { pickTextFile, TextFileError } from '../read-text-file';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/lib/api', () => ({ generateChunk: jest.fn() }));
jest.mock('../read-text-file', () => {
  const actual = jest.requireActual('../read-text-file');
  return { ...actual, pickTextFile: jest.fn() };
});

const mockGenerate = generateChunk as jest.Mock;
const mockPick = pickTextFile as jest.Mock;
const RESULT = { parts: [{ title: 'Photosynthèse', content: 'Texte', questions: [{ prompt: 'Q ?', answer: 'R.' }] }] };

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
});

describe('sizeSummary', () => {
  it('counts words and chunks', () => {
    expect(sizeSummary('mot')).toBe('1 mot — 1 morceau');
    expect(sizeSummary(Array.from({ length: 3001 }, () => 'a').join(' '))).toMatch(/mots — 3 morceaux$/);
  });
});

describe('ImportScreen', () => {
  it('keeps the button disabled until there is text', async () => {
    await renderWithTheme(<ImportScreen />);
    expect(screen.getByRole('button', { name: 'Créer les questions' })).toBeDisabled();
  });

  it('imports pasted text and opens the new document', async () => {
    mockGenerate.mockResolvedValue(RESULT);
    await renderWithTheme(<ImportScreen />);

    await fireEvent.changeText(screen.getByLabelText('Texte'), 'Les plantes captent la lumière.');
    expect(screen.getByText('5 mots — 1 morceau')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    expect(mockGenerate).toHaveBeenCalledWith(
      { text: 'Les plantes captent la lumière.', granularity: 2, chunkIndex: 0, chunkCount: 1 },
      expect.objectContaining({ signal: expect.any(Object) }),
    );
    const params = mockRouter.push.mock.calls[0][0].params as { id: string };
    expect(getReadingDocument(mockDb, Number(params.id))?.title).toBe('Les plantes captent la lumière.');
    expect(screen.getByLabelText('Texte').props.value).toBe('');
  });

  it('shows the chunk progress, then the error with retry and cancel', async () => {
    let fail!: (error: Error) => void;
    mockGenerate.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await renderWithTheme(<ImportScreen />);
    await fireEvent.changeText(screen.getByLabelText('Titre (facultatif)'), 'Mes notes');
    await fireEvent.changeText(screen.getByLabelText('Texte'), 'Un texte.');
    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    expect(screen.getByText('Morceau 1/1')).toBeTruthy();
    await act(async () => fail(new Error('Jeton refusé')));
    expect(screen.getByText('Import interrompu au morceau 1/1')).toBeTruthy();
    expect(screen.getByText('Jeton refusé')).toBeTruthy();

    mockGenerate.mockResolvedValueOnce(RESULT);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    const params = mockRouter.push.mock.calls[0][0].params as { id: string };
    expect(getReadingDocument(mockDb, Number(params.id))?.title).toBe('Mes notes');
  });

  it('cancels back to the form', async () => {
    mockGenerate.mockReturnValue(new Promise(() => undefined));
    await renderWithTheme(<ImportScreen />);
    await fireEvent.changeText(screen.getByLabelText('Texte'), 'Un texte.');
    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Annuler l’import' }));

    expect(screen.getByLabelText('Texte').props.value).toBe('Un texte.');
  });

  it('fills the form from a .txt or .md file', async () => {
    mockPick.mockResolvedValue({ name: 'cours_bio.md', text: '# Cellule\nTexte' });
    await renderWithTheme(<ImportScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un fichier .txt ou .md' }));

    expect(screen.getByLabelText('Titre (facultatif)').props.value).toBe('cours bio');
    expect(screen.getByLabelText('Texte').props.value).toBe('# Cellule\nTexte');
  });

  it.each([
    [new TextFileError('Ce fichier est trop gros (2 Mo au maximum).'), 'Ce fichier est trop gros (2 Mo au maximum).'],
    [new Error('natif'), 'Impossible d’ouvrir le sélecteur de fichiers.'],
  ])('explains a file problem: %p', async (error, message) => {
    mockPick.mockRejectedValue(error);
    await renderWithTheme(<ImportScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un fichier .txt ou .md' }));

    expect(screen.getByText(message)).toBeTruthy();
  });

  it('does nothing when the file picker is cancelled', async () => {
    mockPick.mockResolvedValue(null);
    await renderWithTheme(<ImportScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un fichier .txt ou .md' }));

    expect(screen.getByLabelText('Texte').props.value).toBe('');
  });
});
