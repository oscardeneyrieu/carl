import { handleExtract } from '@/server/extract-handler';
import { readPdfPages } from '@/server/pdf';

/** Texte d'un PDF (unpdf) ou d'un PowerPoint (XML des diapositives). Refuse les PDF scannés. */
export function POST(request: Request): Promise<Response> {
  return handleExtract(request, { readPdfPages });
}
