import type { z } from 'zod';

import { CONCEPTS_MAX_TOKENS, MODELS, TOPIC_MAX_TOKENS } from './config';
import { GenerationError, requestStructured, type GenerateOptions } from './anthropic';
import { buildConceptsPrompt, buildTopicPrompt, CONCEPTS_SYSTEM_PROMPT, TOPIC_SYSTEM_PROMPT } from './prompts';
import {
  analyzeResponseSchema,
  conceptsModelOutputSchema,
  MAX_KEY_CONCEPTS,
  MAX_REASON_CHARS,
  MAX_TERM_CHARS,
  MAX_TOPIC_NAME_CHARS,
  topicModelOutputSchema,
  type AnalyzeRequest,
  type AnalyzeResponse,
} from './schemas';

type TopicOutput = z.infer<typeof topicModelOutputSchema>;
type ConceptsOutput = z.infer<typeof conceptsModelOutputSchema>;

const FALLBACK_TOPIC = 'À classer';
const FALLBACK_TITLE = 'Document importé';

/** Nom d'un sujet existant écrit autrement (casse, espaces) : on reprend celui de l'utilisateur. */
function matchExisting(name: string, existing: readonly string[]): string | undefined {
  const key = name.trim().toLocaleLowerCase('fr');
  return existing.find((topic) => topic.trim().toLocaleLowerCase('fr') === key);
}

function uniqueTerms<T extends { term: string }>(concepts: readonly T[]): T[] {
  const seen = new Set<string>();
  return concepts.filter((concept) => {
    const key = concept.term.trim().toLocaleLowerCase('fr');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Lit le document entier avant la génération : titre et sujet (Haiku, sur le début),
 * notions socles réutilisées plus loin (Sonnet, sur tout le texte). Les deux en parallèle.
 */
export async function analyzeDocument(input: AnalyzeRequest, options: GenerateOptions = {}): Promise<AnalyzeResponse> {
  // Si un des deux appels échoue, l'autre est annulé : on ne paie pas une réponse qui sera jetée.
  const shared = new AbortController();
  const stopShared = () => shared.abort();
  options.signal?.addEventListener('abort', stopShared, { once: true });
  if (options.signal?.aborted) shared.abort();
  const callOptions: GenerateOptions = { ...options, signal: shared.signal };
  const cancelOnFailure = <T>(call: Promise<T>): Promise<T> =>
    call.catch((error: unknown) => {
      shared.abort();
      throw error;
    });

  let topic: TopicOutput;
  let concepts: ConceptsOutput;
  try {
    [topic, concepts] = await Promise.all([
      cancelOnFailure(
        requestStructured(
          {
            model: MODELS.topicDetection,
            maxTokens: TOPIC_MAX_TOKENS,
            system: TOPIC_SYSTEM_PROMPT,
            user: buildTopicPrompt(input),
            schema: topicModelOutputSchema,
            subject: 'ce document',
          },
          callOptions,
        ),
      ),
      cancelOnFailure(
        requestStructured(
          {
            model: MODELS.concepts,
            maxTokens: CONCEPTS_MAX_TOKENS,
            system: CONCEPTS_SYSTEM_PROMPT,
            user: buildConceptsPrompt(input),
            schema: conceptsModelOutputSchema,
            subject: 'ce document',
          },
          callOptions,
        ),
      ),
    ]);
  } finally {
    options.signal?.removeEventListener('abort', stopShared);
  }

  const existingMatch = matchExisting(topic.topicName, input.existingTopics);
  const topicName = existingMatch ?? (topic.topicName.trim().slice(0, MAX_TOPIC_NAME_CHARS) || FALLBACK_TOPIC);
  const related = topic.relatedTopics
    .map((name) => matchExisting(name, input.existingTopics))
    .filter((name): name is string => name !== undefined && name !== topicName);

  const result = analyzeResponseSchema.safeParse({
    title: topic.title.trim() || FALLBACK_TITLE,
    topicName,
    isExistingTopic: existingMatch !== undefined,
    relatedTopics: [...new Set(related)],
    keyConcepts: uniqueTerms(
      concepts.keyConcepts
        .map((concept) => ({
          term: concept.term.trim().slice(0, MAX_TERM_CHARS),
          reason: concept.reason.trim().slice(0, MAX_REASON_CHARS),
        }))
        .filter((concept) => concept.term.length > 0 && concept.reason.length > 0),
    ).slice(0, MAX_KEY_CONCEPTS),
  });
  if (!result.success) throw new GenerationError('Analyse du document inexploitable : réessaie.', 502);
  return result.data;
}
