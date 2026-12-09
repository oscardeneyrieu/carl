import { SwipeTabs } from '@/components/navigation/swipe-tabs';
import { GraphLockProvider, useGraphLockState } from '@/features/home/graph-lock';

export const unstable_settings = { initialRouteName: '(home)' };

/**
 * Cinq sections, de gauche à droite, l'Accueil au centre : on glisse de l'une à l'autre ou on
 * touche la barre de menu. Sur l'Accueil, le graphe garde le doigt tant qu'il n'est pas verrouillé.
 */
export default function TabsLayout() {
  const graphLock = useGraphLockState();
  return (
    <GraphLockProvider value={graphLock}>
      <SwipeTabs>
        <SwipeTabs.Screen name="learn" options={{ title: 'Apprendre', icon: 'learn' }} />
        <SwipeTabs.Screen name="review" options={{ title: 'Réviser', icon: 'review' }} />
        <SwipeTabs.Screen
          name="(home)"
          options={{ title: 'Accueil', icon: 'home', swipeEnabled: graphLock.homeSwipeEnabled }}
        />
        <SwipeTabs.Screen name="import" options={{ title: 'Importer', icon: 'add' }} />
        <SwipeTabs.Screen name="settings" options={{ title: 'Réglages', icon: 'gear' }} />
      </SwipeTabs>
    </GraphLockProvider>
  );
}
