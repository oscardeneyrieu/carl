import Constants from 'expo-constants';
import type { z } from 'zod';

import {
  analyzeResponseSchema,
  errorResponseSchema,
  extractResponseSchema,
  generateResponseSchema,
  type AnalyzeRequest,
  type AnalyzeResponse,
  type ExtractResponse,
  type GenerateRequest,
  type GenerateResponse,
} from '@/server/schemas';

/** Erreur montrée telle quelle à l'utilisateur. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiEnvironment {
  apiUrl?: string;
  appToken?: string;
  hostUri?: string;
  isWeb: boolean;
}

/** Lu au moment de l'appel : les variables EXPO_PUBLIC_ sont injectées dans le bundle par Expo. */
export function readApiEnvironment(): ApiEnvironment {
  return {
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    appToken: process.env.EXPO_PUBLIC_APP_TOKEN,
    hostUri: Constants.expoConfig?.hostUri,
    isWeb: process.env.EXPO_OS === 'web',
  };
}

/** Hôtes des tunnels Expo : le téléphone joint le PC par Internet, en https. */
const TUNNEL_HOST = /\.exp\.direct(:\d+)?$/i;

/**
 * Adresse des routes /api : EXPO_PUBLIC_API_URL si elle est fournie,
 * sinon le PC qui sert l'app (`expo start`), sinon la même origine sur le web.
 */
export function apiBaseUrl(env: ApiEnvironment): string {
  const explicit = env.apiUrl?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  if (env.isWeb) return '';
  if (env.hostUri) {
    // Tunnel (`expo start --tunnel`) : servi en https ; sur le Wi-Fi local, le PC répond en http.
    const scheme = TUNNEL_HOST.test(env.hostUri) ? 'https' : 'http';
    return `${scheme}://${env.hostUri}`;
  }
  throw new ApiError('Adresse du serveur inconnue : renseigne EXPO_PUBLIC_API_URL dans .env.');
}

async function readError(response: Response): Promise<string> {
  try {
    const parsed = errorResponseSchema.safeParse(await response.json());
    if (parsed.success) return parsed.data.error;
  } catch {
    // Corps non JSON : message générique ci-dessous.
  }
  return `Le serveur a répondu par une erreur (${response.status}).`;
}

export interface GenerateOptions {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  env?: ApiEnvironment;
}

interface ApiCall<T> {
  path: string;
  body: BodyInit;
  /** En-têtes en plus du jeton (ex. content-type du JSON). */
  headers?: Record<string, string>;
  schema: z.ZodType<T>;
}

/** Appelle une route /api avec le jeton de l'app et valide la réponse avec le schéma partagé. */
async function callApi<T>(call: ApiCall<T>, options: GenerateOptions): Promise<T> {
  const env = options.env ?? readApiEnvironment();
  const fetchImpl = options.fetchImpl ?? fetch;
  if (!env.appToken) {
    throw new ApiError('EXPO_PUBLIC_APP_TOKEN manque dans .env : relance `expo start` après l’avoir ajouté.');
  }

  let response: Response;
  try {
    response = await fetchImpl(`${apiBaseUrl(env)}${call.path}`, {
      method: 'POST',
      headers: { ...call.headers, authorization: `Bearer ${env.appToken}` },
      body: call.body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted) throw error;
    throw new ApiError('Impossible de joindre le serveur : vérifie la connexion (même Wi-Fi que le PC, ou serveur en ligne).');
  }

  if (!response.ok) throw new ApiError(await readError(response), response.status);

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError('Réponse illisible du serveur.');
  }
  const parsed = call.schema.safeParse(body);
  if (!parsed.success) throw new ApiError('Réponse du serveur dans un format inattendu.');
  return parsed.data;
}

const JSON_HEADERS = { 'content-type': 'application/json' };

/** Envoie un morceau à /api/generate. */
export function generateChunk(request: GenerateRequest, options: GenerateOptions = {}): Promise<GenerateResponse> {
  return callApi(
    { path: '/api/generate', body: JSON.stringify(request), headers: JSON_HEADERS, schema: generateResponseSchema },
    options,
  );
}

/** Titre, sujet et notions socles du document entier (/api/analyze). */
export function analyzeText(request: AnalyzeRequest, options: GenerateOptions = {}): Promise<AnalyzeResponse> {
  return callApi(
    { path: '/api/analyze', body: JSON.stringify(request), headers: JSON_HEADERS, schema: analyzeResponseSchema },
    options,
  );
}

/** Fichier choisi sur le téléphone : `file` sur le web, `uri` ailleurs. */
export interface UploadFile {
  name: string;
  mimeType?: string;
  uri: string;
  file?: Blob;
}

/** Texte d'un PDF ou d'un PowerPoint, lu côté serveur (/api/extract). */
export function extractFile(upload: UploadFile, options: GenerateOptions = {}): Promise<ExtractResponse> {
  const form = new FormData();
  if (upload.file) {
    form.append('file', upload.file, upload.name);
  } else {
    // React Native envoie le fichier désigné par son uri, sans le charger en mémoire JS.
    form.append('file', { uri: upload.uri, name: upload.name, type: upload.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  }
  return callApi({ path: '/api/extract', body: form, schema: extractResponseSchema }, options);
}
