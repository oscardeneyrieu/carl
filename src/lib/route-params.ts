import { z } from 'zod';

const idSchema = z.coerce.number().int().positive();

/** Identifiant numérique d'une route (`/document/12`) ; `null` si le paramètre est invalide. */
export function parseIdParam(value: string | string[] | undefined): number | null {
  const parsed = idSchema.safeParse(Array.isArray(value) ? value[0] : value);
  return parsed.success ? parsed.data : null;
}
