import { timingSafeEqual } from 'node:crypto';

const BEARER_PREFIX = 'Bearer ';
/** Valeur de .env.example : la garder reviendrait à publier le jeton. */
const PLACEHOLDER_TOKEN = 'change-moi';

/** Compare deux chaînes en temps constant (pas d'indice sur la longueur du préfixe commun). */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export type AuthResult = { ok: true } | { ok: false; status: 401 | 500; error: string };

/**
 * Vérifie le jeton `Authorization: Bearer <APP_TOKEN>`.
 * Sans APP_TOKEN configuré, le serveur refuse tout plutôt que d'ouvrir l'accès.
 */
export function checkAppToken(request: Request, expected = process.env.APP_TOKEN): AuthResult {
  if (!expected || expected === PLACEHOLDER_TOKEN) {
    return { ok: false, status: 500, error: 'Serveur mal configuré : APP_TOKEN est absent ou garde sa valeur d’exemple.' };
  }
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith(BEARER_PREFIX) ? header.slice(BEARER_PREFIX.length) : '';
  if (!token || !safeEqual(token, expected)) {
    return { ok: false, status: 401, error: 'Jeton refusé : EXPO_PUBLIC_APP_TOKEN doit être égal à APP_TOKEN.' };
  }
  return { ok: true };
}
