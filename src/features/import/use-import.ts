import { useCallback, useEffect, useRef, useState } from 'react';

import type { Granularity } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import { chunkText, deriveTitle } from '@/lib/chunk-text';
import type { GeneratedPart } from '@/server/schemas';

import { ChunkFailedError, generateAllChunks, saveImportedDocument, type GenerateFn } from './run-import';

export type ImportState =
  | { status: 'idle' }
  | { status: 'running'; current: number; total: number }
  | { status: 'error'; stage: 'generation' | 'save'; message: string; current: number; total: number };

interface PendingJob {
  title: string;
  granularity: Granularity;
  chunks: string[];
  failedIndex: number;
  partsSoFar: readonly GeneratedPart[];
}

export interface ImportRequest {
  text: string;
  title: string;
  granularity: Granularity;
}

export interface UseImport {
  state: ImportState;
  start: (request: ImportRequest) => void;
  retry: () => void;
  cancel: () => void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Erreur inconnue pendant l’import.';
}

/**
 * Import d'un texte : découpage, génération morceau par morceau (progression), enregistrement.
 * Après une erreur, « Réessayer » reprend au morceau qui a échoué.
 */
export interface ImportOptions {
  /** Appelé une fois le document enregistré (l'état revient à « idle »). */
  onDone: (documentId: number) => void;
  now?: () => Date;
}

const currentDate = () => new Date();

export function useImport(db: CarlDb, generate: GenerateFn, { onDone, now = currentDate }: ImportOptions): UseImport {
  const [state, setState] = useState<ImportState>({ status: 'idle' });
  const controller = useRef<AbortController | null>(null);
  const pending = useRef<PendingJob | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(
    async (job: PendingJob) => {
      controller.current?.abort();
      const own = new AbortController();
      controller.current = own;
      pending.current = job;
      setState({ status: 'running', current: Math.min(job.failedIndex + 1, job.chunks.length), total: job.chunks.length });

      const total = job.chunks.length;
      let parts: GeneratedPart[];
      try {
        parts = await generateAllChunks({
          chunks: job.chunks,
          granularity: job.granularity,
          startIndex: job.failedIndex,
          previousParts: job.partsSoFar,
          generate,
          signal: own.signal,
          onProgress: (current) => {
            if (!own.signal.aborted) setState({ status: 'running', current, total });
          },
        });
      } catch (error) {
        if (own.signal.aborted) return;
        const failed = error instanceof ChunkFailedError ? error : new ChunkFailedError(error, job.failedIndex, []);
        pending.current = { ...job, failedIndex: failed.failedIndex, partsSoFar: failed.partsSoFar };
        setState({ status: 'error', stage: 'generation', message: errorMessage(failed), current: failed.failedIndex + 1, total });
        return;
      }
      if (own.signal.aborted) return;

      try {
        const documentId = saveImportedDocument(db, { title: job.title, granularity: job.granularity, parts }, now());
        pending.current = null;
        setState({ status: 'idle' });
        onDone(documentId);
      } catch {
        // Tout est généré : « Réessayer » ne relance que l'enregistrement.
        pending.current = { ...job, failedIndex: total, partsSoFar: parts };
        setState({ status: 'error', stage: 'save', message: 'Enregistrement impossible sur le téléphone.', current: total, total });
      }
    },
    [db, generate, now, onDone],
  );

  const start = useCallback(
    (request: ImportRequest) => {
      const chunks = chunkText(request.text);
      if (chunks.length === 0) {
        setState({ status: 'error', stage: 'generation', message: 'Le texte est vide.', current: 0, total: 0 });
        return;
      }
      const title = request.title.trim() || deriveTitle(request.text);
      void run({ title, granularity: request.granularity, chunks, failedIndex: 0, partsSoFar: [] });
    },
    [run],
  );

  const retry = useCallback(() => {
    if (pending.current) void run(pending.current);
  }, [run]);

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    pending.current = null;
    setState({ status: 'idle' });
  }, []);

  return { state, start, retry, cancel };
}
