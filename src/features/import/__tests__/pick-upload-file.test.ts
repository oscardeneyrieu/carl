import * as DocumentPicker from 'expo-document-picker';

import { MAX_UPLOAD_BYTES } from '@/server/schemas';

import { pickUploadFile, titleFromUploadName, UploadFileError } from '../pick-upload-file';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const getDocumentAsync = DocumentPicker.getDocumentAsync as jest.Mock;

function picked(asset: Partial<DocumentPicker.DocumentPickerAsset>) {
  return { canceled: false, assets: [{ name: 'cours.pdf', uri: 'file:///cours.pdf', lastModified: 0, ...asset }] };
}

beforeEach(() => getDocumentAsync.mockReset());

describe('titleFromUploadName', () => {
  it('drops the extension and separators', () => {
    expect(titleFromUploadName('cours_de-geologie.PDF')).toBe('cours de geologie');
    expect(titleFromUploadName('Diapos.pptx')).toBe('Diapos');
  });
});

describe('pickUploadFile', () => {
  it('returns null when the user cancels', async () => {
    getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickUploadFile('pdf')).resolves.toBeNull();
  });

  it('returns the picked PDF without reading it, with its mime type', async () => {
    getDocumentAsync.mockResolvedValue(picked({ size: 1000 }));

    await expect(pickUploadFile('pdf')).resolves.toEqual({
      name: 'cours.pdf',
      uri: 'file:///cours.pdf',
      mimeType: 'application/pdf',
      file: undefined,
    });
    expect(getDocumentAsync).toHaveBeenCalledWith(expect.objectContaining({ type: expect.arrayContaining(['application/pdf']) }));
  });

  it('keeps the browser file object on the web', async () => {
    const file = new File(['x'], 'diapos.pptx');
    getDocumentAsync.mockResolvedValue(picked({ name: 'diapos.pptx', uri: 'blob:x', file, mimeType: 'application/x' }));

    await expect(pickUploadFile('pptx')).resolves.toMatchObject({ name: 'diapos.pptx', file, mimeType: 'application/x' });
  });

  it('refuses another kind of file', async () => {
    getDocumentAsync.mockResolvedValue(picked({ name: 'notes.docx' }));
    await expect(pickUploadFile('pdf')).rejects.toThrow(new UploadFileError('Choisis un fichier PDF.'));
  });

  it('refuses a file over 20 MB', async () => {
    getDocumentAsync.mockResolvedValue(picked({ size: MAX_UPLOAD_BYTES + 1 }));
    await expect(pickUploadFile('pdf')).rejects.toThrow('20 Mo au maximum');
  });

  it('returns null when no asset comes back', async () => {
    getDocumentAsync.mockResolvedValue({ canceled: false, assets: [] });
    await expect(pickUploadFile('pptx')).resolves.toBeNull();
  });
});
