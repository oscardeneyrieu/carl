import { generateParts as defaultGenerateParts, GenerationError } from './anthropic';
import { checkAppToken } from './auth';
import { MAX_BODY_BYTES } from './config';
import { generateRequestSchema, type GenerateRequest, type GenerateResponse } from './schemas';

function errorJson(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

export interface GenerateDeps {
  generateParts: (input: GenerateRequest, options: { signal?: AbortSignal }) => Promise<GenerateResponse>;
  appToken?: string;
}

/** POST /api/generate : jeton, taille, validation zod, puis Claude. */
export async function handleGenerate(
  request: Request,
  deps: GenerateDeps = { generateParts: defaultGenerateParts },
): Promise<Response> {
  const auth = checkAppToken(request, deps.appToken ?? process.env.APP_TOKEN);
  if (!auth.ok) return errorJson(auth.error, auth.status);

  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (!Number.isFinite(declaredLength) || declaredLength > MAX_BODY_BYTES) {
    return errorJson('Morceau trop volumineux.', 413);
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return errorJson('Corps de requête illisible.', 400);
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return errorJson('Morceau trop volumineux.', 413);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return errorJson('Corps de requête JSON invalide.', 400);
  }

  const parsed = generateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorJson(parsed.error.issues[0]?.message ?? 'Requête invalide.', 400);
  }

  try {
    return Response.json(await deps.generateParts(parsed.data, { signal: request.signal }));
  } catch (error) {
    if (error instanceof GenerationError) return errorJson(error.message, error.status);
    console.error('[generate] erreur inattendue', error);
    return errorJson('Erreur inattendue pendant la génération.', 500);
  }
}
