import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export interface GraphLock {
  /** Graphe verrouillé : il ne bouge plus, le doigt fait glisser d'une section à l'autre. */
  locked: boolean;
  setLocked: (locked: boolean) => void;
  /** Le graphe est affiché (l'Accueil a au moins un sujet). */
  setShown: (shown: boolean) => void;
}

const GraphLockContext = createContext<GraphLock>({
  locked: false,
  setLocked: () => undefined,
  setShown: () => undefined,
});

export interface GraphLockState extends GraphLock {
  /** L'Accueil laisse passer le glissement entre sections : pas de graphe, ou graphe verrouillé. */
  homeSwipeEnabled: boolean;
}

/** État du verrou, gardé par le navigateur d'onglets : il survit aux allers-retours entre sections. */
export function useGraphLockState(): GraphLockState {
  const [locked, setLocked] = useState(false);
  const [shown, setShown] = useState(false);
  return { locked, setLocked, setShown, homeSwipeEnabled: locked || !shown };
}

export function GraphLockProvider({ value, children }: { value: GraphLock; children: ReactNode }) {
  return <GraphLockContext.Provider value={value}>{children}</GraphLockContext.Provider>;
}

export function useGraphLock(): GraphLock {
  return useContext(GraphLockContext);
}

/** Signale au navigateur que le graphe occupe l'écran, tant que `shown` est vrai. */
export function useReportGraphShown(shown: boolean): void {
  const { setShown } = useGraphLock();
  useEffect(() => {
    if (!shown) return undefined;
    setShown(true);
    return () => setShown(false);
  }, [shown, setShown]);
}
