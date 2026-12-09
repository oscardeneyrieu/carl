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

/** Notions socles : au plus ce nombre par document. */
export const MAX_KEY_CONCEPTS = 30;
export const MAX_TERM_CHARS = 120;
export const MAX_REASON_CHARS = 400;

/**
 * Notion socle : terme introduit dans le document puis réutilisé plus loin comme acquis.
 * Les questions de la partie qui l'introduit doivent l'ancrer.
 */
export const keyConceptSchema = z.object({
  term: z.string().trim().min(1).max(MAX_TERM_CHARS),
  reason: z.string().trim().min(1).max(MAX_REASON_CHARS),
});

export type KeyConcept = z.infer<typeof keyConceptSchema>;

export const generateRequestSchema = z
  .object({
    text: z.string().trim().min(1, 'Le texte est vide.').max(MAX_CHUNK_CHARS, 'Ce morceau est trop long.'),
    granularity: granularitySchema,
    chunkIndex: z.number().int().min(0),
    chunkCount: z.number().int().min(1).max(MAX_CHUNK_COUNT, 'Texte découpé en trop de morceaux.'),
    keyConcepts: z.array(keyConceptSchema).max(MAX_KEY_CONCEPTS).optional(),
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

/* ---------- /api/analyze : lecture du document entier avant la génération ---------- */

/** Au-delà (~100 000 mots), seul le début du document est analysé. */
export const MAX_ANALYSIS_CHARS = 600_000;
export const MAX_EXISTING_TOPICS = 200;
export const MAX_TOPIC_NAME_CHARS = 80;

const topicNameSchema = z.string().trim().min(1).max(MAX_TOPIC_NAME_CHARS);

export const analyzeRequestSchema = z.object({
  text: z.string().trim().min(1, 'Le texte est vide.').max(MAX_ANALYSIS_CHARS, 'Document trop long pour l’analyse.'),
  existingTopics: z.array(topicNameSchema).max(MAX_EXISTING_TOPICS),
});

export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

/** Forme demandée à Haiku pour le titre et le sujet. */
export const topicModelOutputSchema = z.object({
  title: z.string(),
  topicName: z.string(),
  isExistingTopic: z.boolean(),
  relatedTopics: z.array(z.string()),
});

/** Forme demandée à Sonnet pour les notions socles. */
export const conceptsModelOutputSchema = z.object({
  keyConcepts: z.array(z.object({ term: z.string(), reason: z.string() })),
});

export const analyzeResponseSchema = z.object({
  title: nonEmpty,
  topicName: topicNameSchema,
  isExistingTopic: z.boolean(),
  relatedTopics: z.array(topicNameSchema),
  keyConcepts: z.array(keyConceptSchema).max(MAX_KEY_CONCEPTS),
});

export type AnalyzeResponse = z.infer<typeof analyzeResponseSchema>;

/* ---------- /api/extract : texte d'un PDF ou d'un PowerPoint ---------- */

/** 20 Mo : un gros cours en PDF passe, un fichier vidéo déguisé non. */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const extractResponseSchema = z.object({
  text: nonEmpty,
  sourceType: z.enum(['pdf', 'pptx']),
  /** Pages du PDF ou diapositives du PowerPoint. */
  pageCount: z.number().int().min(1),
});

export type ExtractResponse = z.infer<typeof extractResponseSchema>;
