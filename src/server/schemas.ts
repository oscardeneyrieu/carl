import { z } from 'zod';

/**
 * Contrat de /api/generate, partagé par le serveur et l'app.
 * Ne contient que des schémas zod : aucun secret, aucun import du SDK.
 */

/** Taille maximale d'un morceau accepté par le serveur (l'app découpe à ~1 500 mots). */
export const MAX_CHUNK_CHARS = 20_000;

export const granularitySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/** Garde-fou : un texte de 2 Mo découpé à ~1 500 mots reste bien en dessous. */
export const MAX_CHUNK_COUNT = 1_000;

export const generateRequestSchema = z
  .object({
    text: z.string().trim().min(1, 'Le texte est vide.').max(MAX_CHUNK_CHARS, 'Ce morceau est trop long.'),
    granularity: granularitySchema,
    chunkIndex: z.number().int().min(0),
    chunkCount: z.number().int().min(1).max(MAX_CHUNK_COUNT, 'Texte découpé en trop de morceaux.'),
  })
  .refine((request) => request.chunkIndex < request.chunkCount, {
    message: 'Numéro de morceau incohérent.',
    path: ['chunkIndex'],
  });

export type GenerateRequest = z.infer<typeof generateRequestSchema>;

/**
 * Forme demandée au modèle (sorties structurées). Sans contraintes de longueur :
 * le format JSON imposé au modèle ne les gère pas toutes ; on nettoie après.
 */
export const modelOutputSchema = z.object({
  parts: z.array(
    z.object({
      title: z.string(),
      content: z.string(),
      questions: z.array(z.object({ prompt: z.string(), answer: z.string() })),
    }),
  ),
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;

const nonEmpty = z.string().trim().min(1);

/** Réponse renvoyée à l'app, validée des deux côtés. */
export const generateResponseSchema = z.object({
  parts: z
    .array(
      z.object({
        title: nonEmpty,
        content: nonEmpty,
        questions: z.array(z.object({ prompt: nonEmpty, answer: nonEmpty })),
      }),
    )
    .min(1),
});

export type GenerateResponse = z.infer<typeof generateResponseSchema>;
export type GeneratedPart = GenerateResponse['parts'][number];

export const errorResponseSchema = z.object({ error: z.string() });
