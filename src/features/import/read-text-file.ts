import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

/** Limite raisonnable pour un fichier texte (≈ 1 000 pages). */
export const MAX_TEXT_FILE_BYTES = 2_000_000;
const ACCEPTED_EXTENSIONS = /\.(txt|md|markdown)$/i;

export interface PickedText {
  name: string;
  text: string;
}

export class TextFileError extends Error {}

/** Titre par défaut : le nom du fichier sans son extension. */
export function titleFromFileName(name: string): string {
  return name.replace(ACCEPTED_EXTENSIONS, '').replace(/[-_]+/g, ' ').trim();
}

async function readAsset(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (asset.file) return asset.file.text();
  return new File(asset.uri).text();
}

/** Ouvre le sélecteur de fichiers et lit un .txt / .md tel quel. `null` si l'utilisateur annule. */
export async function pickTextFile(): Promise<PickedText | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/plain', 'text/markdown', 'text/x-markdown', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  if (!asset) return null;
  if (!ACCEPTED_EXTENSIONS.test(asset.name)) {
    throw new TextFileError('Choisis un fichier .txt ou .md. Le PDF et le PowerPoint arrivent bientôt.');
  }
  if (asset.size !== undefined && asset.size > MAX_TEXT_FILE_BYTES) {
    throw new TextFileError('Ce fichier est trop gros (2 Mo au maximum).');
  }

  let text: string;
  try {
    text = await readAsset(asset);
  } catch {
    throw new TextFileError('Impossible de lire ce fichier.');
  }
  // La taille annoncée par le sélecteur peut manquer : on vérifie aussi après lecture.
  if (text.length > MAX_TEXT_FILE_BYTES) throw new TextFileError('Ce fichier est trop gros (2 Mo au maximum).');
  return { name: asset.name, text };
}
