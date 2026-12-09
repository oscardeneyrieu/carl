import { handleAnalyze } from '@/server/analyze-handler';

/** Titre, sujet (Haiku) et notions socles (Sonnet) du document entier. La clé reste sur le serveur. */
export function POST(request: Request): Promise<Response> {
  return handleAnalyze(request);
}
