/** Modèles Claude utilisés par les routes /api (côté serveur uniquement). */
export const MODELS = {
  /** Découpage par sens + questions. */
  generation: 'claude-sonnet-5-5',
  /** Détection du titre et du sujet. */
  topicDetection: 'claude-haiku-5-5',
  /** Notions socles, sur le document entier. */
  concepts: 'claude-sonnet-5-5',
} as const;

export const TOPIC_MAX_TOKENS = 1_000;
export const CONCEPTS_MAX_TOKENS = 8_000;
/** Début du texte envoyé à Haiku pour deviner le sujet. */
export const TOPIC_SAMPLE_CHARS = 8_000;

/** Assez pour renvoyer le texte d'un morceau (~1 500 mots) découpé, plus ses questions. */
export const GENERATION_MAX_TOKENS = 16_000;

/** Repli côté serveur si Sonnet est indisponible ou décline : la requête aboutit quand même. */
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** Taille maximale du corps d'une requête /api/generate (le morceau, les notions socles, l'enveloppe JSON). */
export const MAX_BODY_BYTES = 130_000;

/** Corps de /api/analyze : 600 000 caractères (jusqu’à 4 octets chacun), plus la liste des sujets. */
export const MAX_ANALYZE_BODY_BYTES = 2_600_000;
