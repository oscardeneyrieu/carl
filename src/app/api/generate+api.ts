import { handleGenerate } from '@/server/generate-handler';

/** Découpage + questions d'un morceau de texte (Sonnet). La clé Anthropic ne quitte pas le serveur. */
export function POST(request: Request): Promise<Response> {
  return handleGenerate(request);
}
