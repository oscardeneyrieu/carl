import { extractText, getDocumentProxy } from 'unpdf';

import { GenerationError } from './anthropic';

/** Au-delà, le PDF est refusé avant la lecture du texte (temps et mémoire du serveur). */
export const MAX_PDF_PAGES = 600;

/**
 * Texte de chaque page d'un PDF (unpdf, sans dépendance native). Isolé ici : seule la
 * route /api/extract l'importe, les tests passent par une fausse fonction.
 */
export async function readPdfPages(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocumentProxy(bytes);
  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new GenerationError(`Ce PDF a plus de ${MAX_PDF_PAGES} pages : découpe-le avant de l’importer.`, 413);
  }
  const { text } = await extractText(pdf, { mergePages: false });
  return text;
}
