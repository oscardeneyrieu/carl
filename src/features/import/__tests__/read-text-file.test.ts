import * as DocumentPicker from 'expo-document-picker';

import { MAX_TEXT_FILE_BYTES, pickTextFile, TextFileError, titleFromFileName } from '../read-text-file';

const mockFileText = jest.fn();

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({ text: mockFileText })),
}));

const getDocumentAsync = DocumentPicker.getDocumentAsync as jest.Mock;

function picked(asset: Partial<DocumentPicker.DocumentPickerAsset>) {
  return { canceled: false, assets: [{ name: 'notes.md', uri: 'file:///notes.md', lastModified: 0, ...asset }] };
}

describe('titleFromFileName', () => {
  it('drops the extension and separators', () => {
    expect(titleFromFileName('cours_de-biologie.md')).toBe('cours de biologie');
    expect(titleFromFileName('Notes.TXT')).toBe('Notes');
  });
});

describe('pickTextFile', () => {
  beforeEach(() => {
    getDocumentAsync.mockReset();
    mockFileText.mockReset();
  });

  it('returns null when the user cancels', async () => {
    getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickTextFile()).resolves.toBeNull();
  });

  it('reads a native file as text', async () => {
    getDocumentAsync.mockResolvedValue(picked({}));
    mockFileText.mockResolvedValue('# Titre\nTexte');

    await expect(pickTextFile()).resolves.toEqual({ name: 'notes.md', text: '# Titre\nTexte' });
  });

  it('reads the web File object when present', async () => {
    const file = { text: () => Promise.resolve('web') } as unknown as File;
    getDocumentAsync.mockResolvedValue(picked({ name: 'a.txt', file }));

    await expect(pickTextFile()).resolves.toEqual({ name: 'a.txt', text: 'web' });
  });

  it.each([
    ['another extension', { name: 'slides.pdf' }, /\.txt ou \.md/],
    ['a file too big', { size: MAX_TEXT_FILE_BYTES + 1 }, /trop gros/],
  ])('refuses %s', async (_label, asset, message) => {
    getDocumentAsync.mockResolvedValue(picked(asset));
    await expect(pickTextFile()).rejects.toThrow(message);
  });

  it('refuses a file too big once read when its size was not announced', async () => {
    getDocumentAsync.mockResolvedValue(picked({ size: undefined }));
    mockFileText.mockResolvedValue('a'.repeat(MAX_TEXT_FILE_BYTES + 1));

    await expect(pickTextFile()).rejects.toThrow(/trop gros/);
  });

  it('explains an unreadable file', async () => {
    getDocumentAsync.mockResolvedValue(picked({}));
    mockFileText.mockRejectedValue(new Error('io'));

    await expect(pickTextFile()).rejects.toBeInstanceOf(TextFileError);
  });

  it('returns null when no asset comes back', async () => {
    getDocumentAsync.mockResolvedValue({ canceled: false, assets: [] });
    await expect(pickTextFile()).resolves.toBeNull();
  });
});
