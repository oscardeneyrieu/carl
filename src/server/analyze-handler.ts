import { analyzeDocument as defaultAnalyzeDocument } from './analysis';
import { MAX_ANALYZE_BODY_BYTES } from './config';
import { errorResponse, readJsonRequest } from './http';
import { analyzeRequestSchema, type AnalyzeRequest, type AnalyzeResponse } from './schemas';

export interface AnalyzeDeps {
  analyzeDocument: (input: AnalyzeRequest, options: { signal?: AbortSignal }) => Promise<AnalyzeResponse>;
  appToken?: string;
}

/** POST /api/analyze : titre, sujet et notions socles du document entier. */
export async function handleAnalyze(
  request: Request,
  deps: AnalyzeDeps = { analyzeDocument: defaultAnalyzeDocument },
): Promise<Response> {
  const body = await readJsonRequest(request, {
    schema: analyzeRequestSchema,
    maxBytes: MAX_ANALYZE_BODY_BYTES,
    appToken: deps.appToken,
    tooLarge: 'Document trop volumineux pour l’analyse.',
  });
  if (!body.ok) return body.response;

  try {
    return Response.json(await deps.analyzeDocument(body.data, { signal: request.signal }));
  } catch (error) {
    return errorResponse(error, 'analyze');
  }
}
