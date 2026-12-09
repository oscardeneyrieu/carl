import type { z } from 'zod';

import { GenerationError } from './anthropic';
import { checkAppToken } from './auth';

export function errorJson(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

/**
 * Corps de la requête, lu par morceaux : s'arrête dès que la limite est dépassée, même quand
 * le client n'annonce pas de taille (envoi « chunked »). Rien n'est mis en mémoire au-delà.
 */
export async function readBodyCapped(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | 'too-large'> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (!Number.isFinite(declared) || declared > maxBytes) return 'too-large';
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return 'too-large';
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export type ParsedBody<T> = { ok: true; data: T } | { ok: false; response: Response };

export interface JsonRequestRules<T> {
  schema: z.ZodType<T>;
  maxBytes: number;
  appToken?: string;
  tooLarge: string;
}

/** Jeton, taille (annoncée puis réelle), JSON, puis validation zod : rien n'atteint Claude avant. */
export async function readJsonRequest<T>(request: Request, rules: JsonRequestRules<T>): Promise<ParsedBody<T>> {
  const auth = checkAppToken(request, rules.appToken ?? process.env.APP_TOKEN);
  if (!auth.ok) return { ok: false, response: errorJson(auth.error, auth.status) };

  let raw: string;
  try {
    const bytes = await readBodyCapped(request, rules.maxBytes);
    if (bytes === 'too-large') return { ok: false, response: errorJson(rules.tooLarge, 413) };
    raw = new TextDecoder().decode(bytes);
  } catch {
    return { ok: false, response: errorJson('Corps de requête illisible.', 400) };
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, response: errorJson('Corps de requête JSON invalide.', 400) };
  }

  const parsed = rules.schema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, response: errorJson(parsed.error.issues[0]?.message ?? 'Requête invalide.', 400) };
  }
  return { ok: true, data: parsed.data };
}

/** Erreur connue → son message ; le reste est tracé côté serveur et reste générique pour l'app. */
export function errorResponse(error: unknown, label: string): Response {
  if (error instanceof GenerationError) return errorJson(error.message, error.status);
  // Nom et message seulement : l'objet complet peut contenir des morceaux du document envoyé.
  console.error(`[${label}] erreur inattendue`, error instanceof Error ? `${error.name}: ${error.message}` : typeof error);
  return errorJson('Erreur inattendue côté serveur.', 500);
}
