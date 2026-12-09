import { SwipeTabs } from '@/components/navigation/swipe-tabs';

/** Quatre sections, de gauche à droite : on glisse de l'une à l'autre ou on touche la barre de menu. */
export default function TabsLayout() {
  return (
    <SwipeTabs>
      <SwipeTabs.Screen name="(home)" options={{ title: 'Accueil', icon: 'home', swipeEnabled: false }} />
      <SwipeTabs.Screen name="learn" options={{ title: 'Apprendre', icon: 'learn' }} />
      <SwipeTabs.Screen name="review" options={{ title: 'Réviser', icon: 'review' }} />
      <SwipeTabs.Screen name="import" options={{ title: 'Importer', icon: 'add' }} />
    </SwipeTabs>
  );
}
