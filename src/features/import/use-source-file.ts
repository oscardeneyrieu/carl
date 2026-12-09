import { useCallback, useEffect, useRef, useState } from 'react';

import type { ExtractResponse } from '@/server/schemas';
import type { UploadFile } from '@/lib/api';

import { pickUploadFile, UploadFileError, type FileSource } from './pick-upload-file';

export type ExtractFn = (file: UploadFile, signal?: AbortSignal) => Promise<ExtractResponse>;

export type SourceFileState =
  | { status: 'empty' }
  | { status: 'reading'; name: string }
  | { status: 'ready'; name: string; extracted: ExtractResponse }
  | { status: 'error'; message: string };

export interface UseSourceFile {
  state: SourceFileState;
  pick: (source: FileSource) => Promise<void>;
  clear: () => void;
}

function messageOf(error: unknown): string {
  if (error instanceof UploadFileError) return error.message;
  return error instanceof Error && error.message ? error.message : 'Impossible de lire ce fichier.';
}

/** Choix d'un PDF ou d'un PowerPoint, puis lecture de son texte par le serveur (« Lecture du fichier »). */
export function useSourceFile(extract: ExtractFn): UseSourceFile {
  const [state, setState] = useState<SourceFileState>({ status: 'empty' });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const pick = useCallback(
    async (source: FileSource) => {
      // Le fichier en cours n'est remplacé qu'une fois un nouveau fichier choisi : annuler le
      // sélecteur laisse l'écran tel qu'il était.
      let file: UploadFile | null;
      try {
        file = await pickUploadFile(source);
      } catch (error) {
        controller.current?.abort();
        controller.current = null;
        setState({ status: 'error', message: messageOf(error) });
        return;
      }
      if (!file) return;
      controller.current?.abort();
      const own = new AbortController();
      controller.current = own;
      setState({ status: 'reading', name: file.name });
      try {
        const extracted = await extract(file, own.signal);
        if (own.signal.aborted) return;
        setState(
          extracted.text.trim()
            ? { status: 'ready', name: file.name, extracted }
            : { status: 'error', message: 'Ce fichier ne contient pas de texte lisible.' },
        );
      } catch (error) {
        if (!own.signal.aborted) setState({ status: 'error', message: messageOf(error) });
      }
    },
    [extract],
  );

  const clear = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setState({ status: 'empty' });
  }, []);

  return { state, pick, clear };
}
