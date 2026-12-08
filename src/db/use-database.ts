import { useEffect, useState } from 'react';

import { prepareDatabase } from './prepare-database';

export type DatabaseStatus = { state: 'loading' } | { state: 'ready' } | { state: 'error'; message: string };

/** Prépare la base au lancement ; les écrans ne s'affichent qu'une fois prête. */
export function useDatabase(): DatabaseStatus {
  const [status, setStatus] = useState<DatabaseStatus>({ state: 'loading' });

  useEffect(() => {
    let active = true;
    prepareDatabase()
      .then(() => {
        if (active) setStatus({ state: 'ready' });
      })
      .catch((error: unknown) => {
        const detail = error instanceof Error ? error.message : String(error);
        if (active) setStatus({ state: 'error', message: `La base locale n’a pas pu être préparée : ${detail}` });
      });
    return () => {
      active = false;
    };
  }, []);

  return status;
}
