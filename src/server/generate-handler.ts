import { generateParts as defaultGenerateParts } from './anthropic';
import { MAX_BODY_BYTES } from './config';
import { errorResponse, readJsonRequest } from './http';
import { generateRequestSchema, type GenerateRequest, type GenerateResponse } from './schemas';

export interface GenerateDeps {
  generateParts: (input: GenerateRequest, options: { signal?: AbortSignal }) => Promise<GenerateResponse>;
  appToken?: string;
}

/** POST /api/generate : jeton, taille, validation zod, puis Claude. */
export async function handleGenerate(
  request: Request,
  deps: GenerateDeps = { generateParts: defaultGenerateParts },
): Promise<Response> {
  const body = await readJsonRequest(request, {
    schema: generateRequestSchema,
    maxBytes: MAX_BODY_BYTES,
    appToken: deps.appToken,
    tooLarge: 'Morceau trop volumineux.',
  });
  if (!body.ok) return body.response;

  try {
    return Response.json(await deps.generateParts(body.data, { signal: request.signal }));
  } catch (error) {
    return errorResponse(error, 'generate');
  }
}
