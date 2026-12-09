import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { useSyncExternalStore, type ComponentType } from 'react';

import type { GraphCanvasProps } from './graph-canvas-props';

async function loadCanvas(): Promise<{ default: ComponentType<GraphCanvasProps> }> {
  const module = await import('./graph-canvas-skia');
  return { default: module.GraphCanvas };
}

/** Version de CanvasKit livrée avec Skia : le fichier .wasm vient du CDN, seulement sur le web. */
const CANVASKIT_VERSION = '0.41.0';
const noSubscription = () => () => undefined;

/** `true` dans le navigateur, `false` au rendu serveur : sans effet ni second rendu inutile. */
function useIsClient(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

const CANVASKIT_OPTIONS = {
  locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/canvaskit-wasm@${CANVASKIT_VERSION}/bin/full/${file}`,
};

/**
 * Sur le web, Skia a besoin de CanvasKit (WebAssembly) avant le premier dessin : on le charge,
 * puis on importe le dessin. Rien au rendu serveur : le graphe n'apparaît que dans le navigateur.
 */
export function GraphCanvas(props: GraphCanvasProps) {
  const isClient = useIsClient();
  if (!isClient) return null;
  return <WithSkiaWeb opts={CANVASKIT_OPTIONS} getComponent={loadCanvas} componentProps={props} />;
}
