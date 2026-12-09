import * as DocumentPicker from 'expo-document-picker';

import type { UploadFile } from '@/lib/api';
import { MAX_UPLOAD_BYTES } from '@/server/schemas';

export type FileSource = 'pdf' | 'pptx';

const FILE_TYPES: Record<FileSource, { mimeTypes: string[]; extension: RegExp; label: string }> = {
  pdf: { mimeTypes: ['application/pdf'], extension: /\.pdf$/i, label: 'PDF' },
  pptx: {
    mimeTypes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    extension: /\.pptx$/i,
    label: 'PowerPoint (.pptx)',
  },
};

export class UploadFileError extends Error {}

/** Titre par défaut : le nom du fichier sans extension ni tirets. */
export function titleFromUploadName(name: string): string {
  return name.replace(/\.(pdf|pptx)$/i, '').replace(/[-_]+/g, ' ').trim();
}

/** Ouvre le sélecteur pour un PDF ou un PowerPoint ; `null` si l'utilisateur annule. Le fichier n'est pas lu ici. */
export async function pickUploadFile(source: FileSource): Promise<UploadFile | null> {
  const type = FILE_TYPES[source];
  const result = await DocumentPicker.getDocumentAsync({
    type: [...type.mimeTypes, 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  if (!asset) return null;
  if (!type.extension.test(asset.name)) {
    throw new UploadFileError(`Choisis un fichier ${type.label}.`);
  }
  const size = asset.size ?? asset.file?.size;
  if (size !== undefined && size > MAX_UPLOAD_BYTES) {
    throw new UploadFileError('Fichier trop lourd : 20 Mo au maximum.');
  }
  return { name: asset.name, uri: asset.uri, mimeType: asset.mimeType ?? type.mimeTypes[0], file: asset.file };
}
