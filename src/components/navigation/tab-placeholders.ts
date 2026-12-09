import type { TabNavigationState } from 'expo-router';

type TabState = TabNavigationState<Record<string, object | undefined>>;
interface PlaceholderRoute {
  key: string | undefined;
  name: string;
}
type Describe<D> = (route: PlaceholderRoute) => D;

function missingNames(state: TabState): string[] {
  return state.routeNames.filter((name) => !state.routes.some((route) => route.name === name));
}

/**
 * Le routeur ne place dans l'état que les sections déjà ouvertes. Pour glisser vers une section
 * jamais visitée, on crée sa fiche (descripteur) dès le départ, sous le nom de la route.
 */
export function addMissingTabDescriptors<D>(
  descriptors: Record<string, D>,
  state: TabState,
  describe: Describe<D>,
): Record<string, D> {
  const missing = missingNames(state);
  if (missing.length === 0) return descriptors;
  const added = Object.fromEntries(missing.map((name) => [name, describe({ key: undefined, name })]));
  return { ...descriptors, ...added };
}

/**
 * Toutes les sections, dans l'ordre de la mise en page ; la section active reste active.
 * Les routes ajoutées servent seulement à l'affichage : elles n'ont pas de paramètres ni
 * d'historique, et le routeur les remplace par les vraies à la première visite.
 */
export function addMissingTabRoutes<S extends TabState>(state: S): S {
  if (missingNames(state).length === 0) return state;
  const focusedKey = state.routes[state.index]?.key;
  const routes = state.routeNames.map(
    (name) => state.routes.find((route) => route.name === name) ?? { key: name, name, params: undefined },
  );
  const index = Math.max(
    0,
    routes.findIndex((route) => route.key === focusedKey),
  );
  return { ...state, index, routes };
}
