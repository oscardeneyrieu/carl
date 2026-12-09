import { act, fireEvent, screen } from '@testing-library/react-native';

import { findOrCreateTopic, getReadingDocument, listLinkedTopicNames } from '@/db/repositories';
import { documents } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import { ImportScreen, sizeSummary } from '@/features/import/import-screen';
import { analyzeText, ApiError, extractFile, generateChunk } from '@/lib/api';
import { mockRouter } from '@/test-utils/expo-router-mock';
import { renderWithTheme } from '@/test-utils/render';
import { createTestDb } from '@/test-utils/test-db';

import { pickUploadFile } from '../pick-upload-file';
import { pickTextFile, TextFileError } from '../read-text-file';

let mockDb: CarlDb;

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expo-router-mock').expoRouterMock);
jest.mock('@/db/client', () => ({ getDb: () => mockDb }));
jest.mock('@/lib/api', () => ({
  ApiError: jest.requireActual('@/lib/api').ApiError,
  analyzeText: jest.fn(),
  extractFile: jest.fn(),
  generateChunk: jest.fn(),
}));
jest.mock('../read-text-file', () => ({ ...jest.requireActual('../read-text-file'), pickTextFile: jest.fn() }));
jest.mock('../pick-upload-file', () => ({ ...jest.requireActual('../pick-upload-file'), pickUploadFile: jest.fn() }));

const mockAnalyze = analyzeText as jest.Mock;
const mockExtract = extractFile as jest.Mock;
const mockGenerate = generateChunk as jest.Mock;
const mockPickText = pickTextFile as jest.Mock;
const mockPickUpload = pickUploadFile as jest.Mock;
const RESULT = { parts: [{ title: 'Photosynthèse', content: 'Texte', questions: [{ prompt: 'Q ?', answer: 'R.' }] }] };
const ANALYSIS = {
  title: 'La photosynthèse',
  topicName: 'Biologie',
  isExistingTopic: false,
  relatedTopics: [],
  keyConcepts: [{ term: 'chlorophylle', reason: 'reprise ensuite' }],
};
const PDF_FILE = { name: 'cours_bio.pdf', uri: 'file:///cours_bio.pdf', mimeType: 'application/pdf' };

beforeEach(() => {
  mockDb = createTestDb();
  jest.clearAllMocks();
  mockAnalyze.mockResolvedValue(ANALYSIS);
  mockGenerate.mockResolvedValue(RESULT);
});

function openedDocumentId(): number {
  const params = mockRouter.push.mock.calls[0][0].params as { id: string };
  return Number(params.id);
}

async function chooseText(text: string) {
  await fireEvent.press(screen.getByRole('radio', { name: 'Texte' }));
  await fireEvent.changeText(screen.getByLabelText('Texte à importer'), text);
}

describe('sizeSummary', () => {
  it('counts words and chunks', () => {
    expect(sizeSummary('mot')).toBe('1 mot — 1 morceau');
    expect(sizeSummary(Array.from({ length: 3001 }, () => 'a').join(' '))).toMatch(/mots — 3 morceaux$/);
  });
});

describe('ImportScreen', () => {
  it('starts on PDF and waits for a file before creating questions', async () => {
    await renderWithTheme(<ImportScreen />);

    expect(screen.getByRole('radio', { name: 'PDF', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Standard', checked: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Créer les questions' })).toBeDisabled();
  });

  it('reads a PDF, analyses it, then saves it after confirmation', async () => {
    mockPickUpload.mockResolvedValue(PDF_FILE);
    mockExtract.mockResolvedValue({ text: 'Les plantes captent la lumière.', sourceType: 'pdf', pageCount: 3 });
    await renderWithTheme(<ImportScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un PDF' }));
    expect(mockExtract).toHaveBeenCalledWith(PDF_FILE, expect.objectContaining({ signal: expect.any(Object) }));
    expect(screen.getByText('cours_bio.pdf')).toBeTruthy();
    expect(screen.getByText('3 pages — 5 mots — 1 morceau')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Expert' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ granularity: 3, keyConcepts: ANALYSIS.keyConcepts }),
      expect.anything(),
    );
    expect(screen.getByText('Questions prêtes')).toBeTruthy();
    expect(screen.getByLabelText('Titre').props.value).toBe('La photosynthèse');
    expect(screen.getByText('Nouveau sujet, créé à l’enregistrement.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer le document' }));

    expect(getReadingDocument(mockDb, openedDocumentId())).toMatchObject({ title: 'La photosynthèse', topicName: 'Biologie' });
    expect(mockDb.select({ sourceType: documents.sourceType }).from(documents).get()).toEqual({ sourceType: 'pdf' });
  });

  it('shows why a file was refused', async () => {
    mockPickUpload.mockResolvedValue(PDF_FILE);
    mockExtract.mockRejectedValue(new ApiError('Ce PDF semble scanné.', 422));
    await renderWithTheme(<ImportScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un PDF' }));

    expect(screen.getByText('Ce PDF semble scanné.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Créer les questions' })).toBeDisabled();
  });

  it('offers the PowerPoint picker', async () => {
    mockPickUpload.mockResolvedValue(null);
    await renderWithTheme(<ImportScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'PowerPoint' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un PowerPoint (.pptx)' }));

    expect(mockPickUpload).toHaveBeenCalledWith('pptx');
    expect(mockExtract).not.toHaveBeenCalled();
  });

  it('files a pasted text under an existing topic and links another one', async () => {
    findOrCreateTopic(mockDb, 'Botanique', new Date());
    findOrCreateTopic(mockDb, 'Chimie', new Date());
    await renderWithTheme(<ImportScreen />);
    await chooseText('Les plantes captent la lumière.');
    expect(screen.getByText('5 mots — 1 morceau')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));
    expect(mockAnalyze).toHaveBeenCalledWith(
      { text: 'Les plantes captent la lumière.', existingTopics: ['Botanique', 'Chimie'] },
      expect.anything(),
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Botanique' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Chimie' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer le document' }));

    expect(getReadingDocument(mockDb, openedDocumentId())?.topicName).toBe('Botanique');
    expect(listLinkedTopicNames(mockDb, findOrCreateTopic(mockDb, 'Botanique', new Date()).id)).toEqual(['Chimie']);
  });

  it('shows the analysis, then the error with retry', async () => {
    let fail!: (error: Error) => void;
    mockAnalyze.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await renderWithTheme(<ImportScreen />);
    await chooseText('Un texte.');
    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    expect(screen.getByText('Analyse du document')).toBeTruthy();
    await act(async () => fail(new Error('Jeton refusé')));
    expect(screen.getByText('Analyse interrompue')).toBeTruthy();
    expect(screen.getByText('Jeton refusé')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(screen.getByText('Questions prêtes')).toBeTruthy();
  });

  it('shows the chunk progress', async () => {
    mockGenerate.mockReturnValue(new Promise(() => undefined));
    await renderWithTheme(<ImportScreen />);
    await chooseText('Un texte.');

    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    expect(screen.getByText('Morceau 1/1')).toBeTruthy();
  });

  it('cancels back to the form, keeping the text', async () => {
    mockAnalyze.mockReturnValue(new Promise(() => undefined));
    await renderWithTheme(<ImportScreen />);
    await chooseText('Un texte.');
    await fireEvent.press(screen.getByRole('button', { name: 'Créer les questions' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Annuler l’import' }));

    expect(screen.getByLabelText('Texte à importer').props.value).toBe('Un texte.');
  });

  it('fills the text from a .txt or .md file', async () => {
    mockPickText.mockResolvedValue({ name: 'cours_bio.md', text: '# Cellule\nTexte' });
    await renderWithTheme(<ImportScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Texte' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un fichier .txt ou .md' }));

    expect(screen.getByLabelText('Texte à importer').props.value).toBe('# Cellule\nTexte');
  });

  it.each([
    [new TextFileError('Ce fichier est trop gros (2 Mo au maximum).'), 'Ce fichier est trop gros (2 Mo au maximum).'],
    [new Error('natif'), 'Impossible d’ouvrir le sélecteur de fichiers.'],
  ])('explains a text file problem: %p', async (error, message) => {
    mockPickText.mockRejectedValue(error);
    await renderWithTheme(<ImportScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Texte' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Choisir un fichier .txt ou .md' }));

    expect(screen.getByText(message)).toBeTruthy();
  });
});
