import { createDocument, findOrCreateTopic, linkTopics, UNSORTED_TOPIC_NAME } from '@/db/repositories';
import type { Granularity, SourceType } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  GenerateRequest,
  GenerateResponse,
  GeneratedPart,
  KeyConcept,
} from '@/server/schemas';

export type GenerateFn = (request: GenerateRequest, signal?: AbortSignal) => Promise<GenerateResponse>;
export type AnalyzeFn = (request: AnalyzeRequest, signal?: AbortSignal) => Promise<AnalyzeResponse>;

export interface ChunkRun {
  chunks: readonly string[];
  granularity: Granularity;
  /** Notions socles du document entier, rappelées pour chaque morceau. */
  keyConcepts?: readonly KeyConcept[];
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
        {
          text: run.chunks[index],
          granularity: run.granularity,
          chunkIndex: index,
          chunkCount: total,
          ...(run.keyConcepts && run.keyConcepts.length > 0 ? { keyConcepts: [...run.keyConcepts] } : {}),
        },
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
  sourceType: SourceType;
  /** Sujet choisi (existant ou nouveau) ; vide : « À classer ». */
  topicName: string;
  /** Sujets existants à relier au sujet choisi. */
  relatedTopics: readonly string[];
  parts: readonly GeneratedPart[];
}

/** Enregistre le document dans son sujet (créé au besoin) et relie les sujets voisins, en une transaction. */
export function saveImportedDocument(db: CarlDb, input: ImportedDocument, now: Date): number {
  return db.transaction((tx) => {
    const topic = findOrCreateTopic(tx, input.topicName.trim() || UNSORTED_TOPIC_NAME, now);
    linkTopics(tx, topic.id, input.relatedTopics);
    return createDocument(
      tx,
      {
        topicId: topic.id,
        title: input.title,
        sourceType: input.sourceType,
        granularity: input.granularity,
        parts: input.parts,
      },
      now,
    );
  });
}
