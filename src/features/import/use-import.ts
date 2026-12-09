import { useCallback, useEffect, useRef, useState } from 'react';

import { listTopicNames } from '@/db/repositories';
import type { Granularity, SourceType } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import { chunkText, deriveTitle } from '@/lib/chunk-text';
import { MAX_ANALYSIS_CHARS, MAX_EXISTING_TOPICS, type AnalyzeResponse, type GeneratedPart } from '@/server/schemas';

import {
  ChunkFailedError,
  generateAllChunks,
  saveImportedDocument,
  type AnalyzeFn,
  type GenerateFn,
} from './run-import';

/** Ce que l'analyse propose ; l'utilisateur confirme ou corrige avant l'enregistrement. */
export interface ImportProposal {
  title: string;
  topicName: string;
  relatedTopics: readonly string[];
  /** Sujets déjà dans Carl, au moment de l'import. */
  existingTopics: readonly string[];
}

export interface ImportChoice {
  title: string;
  topicName: string;
  relatedTopics: readonly string[];
}

export type ImportState =
  | { status: 'idle' }
  | { status: 'analyzing' }
  | { status: 'generating'; current: number; total: number }
  | { status: 'confirm'; proposal: ImportProposal; saveError?: string }
  | { status: 'error'; stage: 'input' | 'analysis' | 'generation'; message: string; current: number; total: number };

export interface ImportRequest {
  text: string;
  granularity: Granularity;
  sourceType: SourceType;
  /** Titre de secours (nom du fichier) si l'analyse n'en donne pas. */
  fallbackTitle?: string;
}

export interface ImportServices {
  analyze: AnalyzeFn;
  generate: GenerateFn;
}

export interface ImportOptions {
  /** Appelé une fois le document enregistré (l'état revient à « idle »). */
  onDone: (documentId: number) => void;
  now?: () => Date;
}

export interface UseImport {
  state: ImportState;
  start: (request: ImportRequest) => void;
  retry: () => void;
  confirm: (choice: ImportChoice) => void;
  cancel: () => void;
}

/** Travail en cours : ce qui est acquis reste acquis quand on réessaie. */
interface ImportJob {
  request: ImportRequest;
  chunks: string[];
  existingTopics: string[];
  analysis?: AnalyzeResponse;
  nextChunk: number;
  parts: readonly GeneratedPart[];
}

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Erreur inconnue pendant l’import.';
}

function proposalFor(job: ImportJob, analysis: AnalyzeResponse): ImportProposal {
  const fallback = job.request.fallbackTitle?.trim() || deriveTitle(job.request.text);
  return {
    title: analysis.title.trim() || fallback,
    topicName: analysis.topicName,
    relatedTopics: analysis.relatedTopics,
    existingTopics: job.existingTopics,
  };
}

const currentDate = () => new Date();

/**
 * Import d'un document : analyse du texte entier (titre, sujet, notions socles), questions
 * morceau par morceau, puis confirmation du titre et du sujet avant l'enregistrement.
 * Après une erreur, « Réessayer » reprend à l'étape (ou au morceau) qui a échoué.
 */
export function useImport(db: CarlDb, services: ImportServices, { onDone, now = currentDate }: ImportOptions): UseImport {
  const { analyze, generate } = services;
  const [state, setState] = useState<ImportState>({ status: 'idle' });
  const controller = useRef<AbortController | null>(null);
  const job = useRef<ImportJob | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const analyzeStep = useCallback(
    async (current: ImportJob, signal: AbortSignal): Promise<AnalyzeResponse | null> => {
      if (current.analysis) return current.analysis;
      setState({ status: 'analyzing' });
      try {
        const text = current.request.text.slice(0, MAX_ANALYSIS_CHARS);
        const analysis = await analyze({ text, existingTopics: current.existingTopics }, signal);
        if (signal.aborted) return null;
        job.current = { ...current, analysis };
        return analysis;
      } catch (error) {
        if (!signal.aborted) {
          setState({ status: 'error', stage: 'analysis', message: errorMessage(error), current: 0, total: current.chunks.length });
        }
        return null;
      }
    },
    [analyze],
  );

  const generateStep = useCallback(
    async (current: ImportJob, analysis: AnalyzeResponse, signal: AbortSignal): Promise<boolean> => {
      const total = current.chunks.length;
      setState({ status: 'generating', current: Math.min(current.nextChunk + 1, total), total });
      try {
        const parts = await generateAllChunks({
          chunks: current.chunks,
          granularity: current.request.granularity,
          keyConcepts: analysis.keyConcepts,
          startIndex: current.nextChunk,
          previousParts: current.parts,
          generate,
          signal,
          onProgress: (chunk) => {
            if (!signal.aborted) setState({ status: 'generating', current: chunk, total });
          },
        });
        if (signal.aborted) return false;
        job.current = { ...current, analysis, nextChunk: total, parts };
        return true;
      } catch (error) {
        if (signal.aborted) return false;
        const failed = error instanceof ChunkFailedError ? error : new ChunkFailedError(error, current.nextChunk, current.parts);
        job.current = { ...current, analysis, nextChunk: failed.failedIndex, parts: failed.partsSoFar };
        setState({ status: 'error', stage: 'generation', message: errorMessage(failed), current: failed.failedIndex + 1, total });
        return false;
      }
    },
    [generate],
  );

  const run = useCallback(
    async (start: ImportJob) => {
      controller.current?.abort();
      const own = new AbortController();
      controller.current = own;
      job.current = start;

      const analysis = await analyzeStep(start, own.signal);
      if (!analysis || !job.current) return;
      const generated = await generateStep(job.current, analysis, own.signal);
      if (!generated || !job.current) return;
      setState({ status: 'confirm', proposal: proposalFor(job.current, analysis) });
    },
    [analyzeStep, generateStep],
  );

  const start = useCallback(
    (request: ImportRequest) => {
      const chunks = chunkText(request.text);
      if (chunks.length === 0) {
        setState({ status: 'error', stage: 'input', message: 'Le texte est vide.', current: 0, total: 0 });
        return;
      }
      const existingTopics = listTopicNames(db).slice(-MAX_EXISTING_TOPICS);
      void run({ request, chunks, existingTopics, nextChunk: 0, parts: [] });
    },
    [db, run],
  );

  const retry = useCallback(() => {
    if (job.current) void run(job.current);
  }, [run]);

  const confirm = useCallback(
    (choice: ImportChoice) => {
      const current = job.current;
      if (!current?.analysis || current.nextChunk < current.chunks.length) return;
      const proposal = proposalFor(current, current.analysis);
      try {
        const documentId = saveImportedDocument(
          db,
          {
            title: choice.title.trim() || proposal.title,
            granularity: current.request.granularity,
            sourceType: current.request.sourceType,
            topicName: choice.topicName,
            relatedTopics: choice.relatedTopics,
            parts: current.parts,
          },
          now(),
        );
        job.current = null;
        setState({ status: 'idle' });
        onDone(documentId);
      } catch (error) {
        // Tout est généré : on reste sur la confirmation pour réessayer l'enregistrement.
        const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
        setState({ status: 'confirm', proposal, saveError: `Enregistrement impossible sur le téléphone${detail}. Réessaie.` });
      }
    },
    [db, now, onDone],
  );

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    job.current = null;
    setState({ status: 'idle' });
  }, []);

  return { state, start, retry, confirm, cancel };
}
