/** Modèles Claude utilisés par les routes /api (côté serveur uniquement). */
export const MODELS = {
  /** Découpage par sens + questions. */
  generation: 'claude-sonnet-5-5',
  /** Détection du sujet (étape 3). */
  topicDetection: 'claude-haiku-5-5',
} as const;

/** Assez pour renvoyer le texte d'un morceau (~1 500 mots) découpé, plus ses questions. */
export const GENERATION_MAX_TOKENS = 16_000;

/** Repli côté serveur si Sonnet est indisponible ou décline : la requête aboutit quand même. */
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** Taille maximale du corps d'une requête /api/generate (le morceau + l'enveloppe JSON). */
export const MAX_BODY_BYTES = 100_000;
