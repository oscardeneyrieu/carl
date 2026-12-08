import Constants from 'expo-constants';

import {
  errorResponseSchema,
  generateResponseSchema,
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

/**
 * Adresse des routes /api : EXPO_PUBLIC_API_URL si elle est fournie,
 * sinon le PC qui sert l'app (`expo start`), sinon la même origine sur le web.
 */
export function apiBaseUrl(env: ApiEnvironment): string {
  const explicit = env.apiUrl?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  if (env.isWeb) return '';
  if (env.hostUri) return `http://${env.hostUri}`;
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

/** Envoie un morceau à /api/generate et valide la réponse avec le même schéma que le serveur. */
export async function generateChunk(request: GenerateRequest, options: GenerateOptions = {}): Promise<GenerateResponse> {
  const env = options.env ?? readApiEnvironment();
  const fetchImpl = options.fetchImpl ?? fetch;
  if (!env.appToken) {
    throw new ApiError('EXPO_PUBLIC_APP_TOKEN manque dans .env : relance `expo start` après l’avoir ajouté.');
  }

  let response: Response;
  try {
    response = await fetchImpl(`${apiBaseUrl(env)}/api/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.appToken}` },
      body: JSON.stringify(request),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted) throw error;
    throw new ApiError('Impossible de joindre le serveur : le téléphone et le PC sont-ils sur le même Wi-Fi ?');
  }

  if (!response.ok) throw new ApiError(await readError(response), response.status);

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError('Réponse illisible du serveur.');
  }
  const parsed = generateResponseSchema.safeParse(body);
  if (!parsed.success) throw new ApiError('Réponse du serveur dans un format inattendu.');
  return parsed.data;
}
