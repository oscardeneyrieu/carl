import { checkAppToken } from './auth';
import { detectKind, extractPdf, extractPptx, type ReadPdfPages } from './extract';
import { errorJson, errorResponse, readBodyCapped } from './http';
import { MAX_UPLOAD_BYTES } from './schemas';

export interface ExtractDeps {
  readPdfPages: ReadPdfPages;
  appToken?: string;
}

/** Marge pour l'enveloppe multipart autour du fichier. */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const TOO_LARGE = 'Fichier trop lourd : 20 Mo au maximum.';

interface UploadedFile {
  name: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

/** Le champ multipart est un fichier (pas une simple chaîne). */
function asUploadedFile(value: unknown): UploadedFile | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Partial<UploadedFile>;
  if (typeof candidate.size !== 'number' || typeof candidate.arrayBuffer !== 'function') return null;
  return { name: typeof candidate.name === 'string' ? candidate.name : '', size: candidate.size, arrayBuffer: () => candidate.arrayBuffer!() };
}

// Les types de FormData côté React Native n'ont pas `get` : on décrit ce qu'on lit.
type ReadableFormData = { get: (name: string) => unknown };

/** POST /api/extract (multipart, champ `file`) : texte d'un PDF ou d'un PowerPoint. */
export async function handleExtract(request: Request, deps: ExtractDeps): Promise<Response> {
  const auth = checkAppToken(request, deps.appToken ?? process.env.APP_TOKEN);
  if (!auth.ok) return errorJson(auth.error, auth.status);

  let file: UploadedFile | null;
  try {
    const body = await readBodyCapped(request, MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES);
    if (body === 'too-large') return errorJson(TOO_LARGE, 413);
    const contentType = request.headers.get('content-type') ?? '';
    const form = (await new Response(body.buffer, { headers: { 'content-type': contentType } }).formData()) as unknown as ReadableFormData;
    file = asUploadedFile(form.get('file'));
  } catch {
    return errorJson('Envoi du fichier illisible.', 400);
  }
  if (!file) return errorJson('Aucun fichier reçu.', 400);
  if (file.size > MAX_UPLOAD_BYTES) return errorJson(TOO_LARGE, 413);
  if (file.size === 0) return errorJson('Ce fichier est vide.', 400);

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectKind(bytes, file.name);
    const result = kind === 'pdf' ? await extractPdf(bytes, deps.readPdfPages) : await extractPptx(bytes);
    return Response.json(result);
  } catch (error) {
    return errorResponse(error, 'extract');
  }
}
