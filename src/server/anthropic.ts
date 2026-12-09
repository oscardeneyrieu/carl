import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';

import { FALLBACK_BETA, GENERATION_MAX_TOKENS, MODELS } from './config';
import { buildGenerationPrompt, GENERATION_SYSTEM_PROMPT } from './prompts';
import {
  generateResponseSchema,
  modelOutputSchema,
  type GenerateRequest,
  type GenerateResponse,
  type ModelOutput,
} from './schemas';

/** Erreur destinée à l'app : message clair en français + statut HTTP. */
export class GenerationError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'GenerationError';
  }
}

let client: Anthropic | undefined;

function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new GenerationError('Clé ANTHROPIC_API_KEY absente côté serveur : renseigne-la dans .env.', 500);
  }
  client ??= new Anthropic();
  return client;
}

/** Trace côté serveur seulement : l'app ne reçoit que le message générique. */
function logUpstreamError(error: unknown): void {
  if (error instanceof Anthropic.APIError) {
    console.error('[claude] Anthropic', error.status, error.requestID ?? '', error.message);
  } else if (!(error instanceof GenerationError)) {
    console.error('[claude] erreur inattendue', error instanceof Error ? `${error.name}: ${error.message}` : typeof error);
  }
}

/** Traduit les erreurs du SDK, de la plus précise à la plus générale. */
export function toGenerationError(error: unknown): GenerationError {
  if (error instanceof GenerationError) return error;
  if (error instanceof Anthropic.AuthenticationError) {
    return new GenerationError('Clé ANTHROPIC_API_KEY refusée par Anthropic : vérifie-la dans .env.', 500);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new GenerationError('Trop de demandes envoyées à Claude : réessaie dans une minute.', 429);
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new GenerationError('Requête refusée par Claude : ce morceau n’a pas pu être traité.', 502);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new GenerationError('Le serveur n’arrive pas à joindre Claude : vérifie la connexion du PC.', 502);
  }
  if (error instanceof Anthropic.APIError) {
    return new GenerationError('Claude est indisponible pour le moment : réessaie plus tard.', 502);
  }
  return new GenerationError('Erreur inattendue pendant la génération.', 500);
}

/** Retire les parties et questions vides, puis valide la forme finale. */
export function cleanOutput(output: ModelOutput): GenerateResponse {
  const parts = output.parts
    .map((part) => ({
      title: part.title.trim(),
      content: part.content.trim(),
      questions: part.questions
        .map((question) => ({ prompt: question.prompt.trim(), answer: question.answer.trim() }))
        .filter((question) => question.prompt.length > 0 && question.answer.length > 0),
    }))
    .filter((part) => part.title.length > 0 && part.content.length > 0);

  const result = generateResponseSchema.safeParse({ parts });
  if (!result.success) throw new GenerationError('Claude n’a renvoyé aucune partie exploitable pour ce morceau.', 502);
  return result.data;
}

function parseModelText<T>(text: string, schema: z.ZodType<T>): T {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new GenerationError('Réponse illisible de Claude : réessaie.', 502);
  }
  const result = schema.safeParse(json);
  if (!result.success) throw new GenerationError('Réponse de Claude dans un format inattendu : réessaie.', 502);
  return result.data;
}

export interface GenerateOptions {
  /** Annulé quand l'app abandonne la requête : on arrête de payer la génération. */
  signal?: AbortSignal;
  client?: Anthropic;
}

export interface StructuredCall<T> {
  model: string;
  maxTokens: number;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  /** Fin de phrase des erreurs : « ce morceau », « ce document »… */
  subject: string;
}

/** Appel Claude à sortie JSON structurée (repli serveur activé), validée avec zod. */
export async function requestStructured<T>(call: StructuredCall<T>, options: GenerateOptions = {}): Promise<T> {
  const anthropic = options.client ?? getClient();
  let message: Anthropic.Beta.BetaMessage;
  try {
    message = await anthropic.beta.messages.create(
      {
        model: call.model,
        max_tokens: call.maxTokens,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        system: call.system,
        messages: [{ role: 'user', content: call.user }],
        output_config: { format: betaZodOutputFormat(call.schema) },
      },
      { signal: options.signal },
    );
  } catch (error) {
    logUpstreamError(error);
    throw toGenerationError(error);
  }

  if (message.stop_reason === 'refusal') {
    throw new GenerationError(`Claude a refusé de traiter ${call.subject}.`, 422);
  }
  if (message.stop_reason === 'max_tokens') {
    throw new GenerationError(`Réponse trop longue pour ${call.subject} : découpe le texte en plus petits morceaux.`, 422);
  }

  const text = message.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('');
  return parseModelText(text, call.schema);
}

/** Découpe un morceau en parties titrées et écrit les questions (Sonnet, sortie JSON structurée). */
export async function generateParts(input: GenerateRequest, options: GenerateOptions = {}): Promise<GenerateResponse> {
  const output = await requestStructured(
    {
      model: MODELS.generation,
      maxTokens: GENERATION_MAX_TOKENS,
      system: GENERATION_SYSTEM_PROMPT,
      user: buildGenerationPrompt(input),
      schema: modelOutputSchema,
      subject: 'ce morceau',
    },
    options,
  );
  return cleanOutput(output);
}
