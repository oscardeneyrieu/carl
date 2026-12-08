import { createDocument, findOrCreateTopic, UNSORTED_TOPIC_NAME } from '@/db/repositories';
import type { Granularity } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import type { GenerateRequest, GenerateResponse, GeneratedPart } from '@/server/schemas';

export type GenerateFn = (request: GenerateRequest, signal?: AbortSignal) => Promise<GenerateResponse>;

export interface ChunkRun {
  chunks: readonly string[];
  granularity: Granularity;
  /** Reprise après une erreur : premier morceau à traiter et parties déjà obtenues. */
  startIndex?: number;
  previousParts?: readonly GeneratedPart[];
  generate: GenerateFn;
  onProgress: (current: number, total: number) => void;
  signal?: AbortSignal;
}

/** Échec sur un morceau : garde ce qui a réussi pour reprendre au même endroit. */
export class ChunkFailedError extends Error {
  constructor(
    readonly cause: unknown,
    readonly failedIndex: number,
    readonly partsSoFar: readonly GeneratedPart[],
  ) {
    super(cause instanceof Error ? cause.message : 'Erreur inconnue.');
    this.name = 'ChunkFailedError';
  }
}

/** Envoie les morceaux un par un, dans l'ordre, et concatène les parties obtenues. */
export async function generateAllChunks(run: ChunkRun): Promise<GeneratedPart[]> {
  const total = run.chunks.length;
  let parts: GeneratedPart[] = [...(run.previousParts ?? [])];

  for (let index = run.startIndex ?? 0; index < total; index += 1) {
    run.onProgress(index + 1, total);
    try {
      const result = await run.generate(
        { text: run.chunks[index], granularity: run.granularity, chunkIndex: index, chunkCount: total },
        run.signal,
      );
      parts = [...parts, ...result.parts];
    } catch (error) {
      throw new ChunkFailedError(error, index, parts);
    }
  }
  return parts;
}

export interface ImportedDocument {
  title: string;
  granularity: Granularity;
  parts: readonly GeneratedPart[];
}

/** Enregistre le document généré dans le sujet « À classer » (détection automatique : étape 3). */
export function saveImportedDocument(db: CarlDb, input: ImportedDocument, now: Date): number {
  const topic = findOrCreateTopic(db, UNSORTED_TOPIC_NAME, now);
  return createDocument(
    db,
    { topicId: topic.id, title: input.title, sourceType: 'text', granularity: input.granularity, parts: input.parts },
    now,
  );
}
