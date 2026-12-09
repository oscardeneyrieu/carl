import { fireEvent, screen } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { renderWithTheme } from '@/test-utils/render';

import { FloatingTabBar, type TabBarItem } from '../floating-tab-bar';
import { canSwipeFrom, clampPage, resistPosition, targetPage } from '../swipe-math';
import { addMissingTabDescriptors, addMissingTabRoutes } from '../tab-placeholders';

const ITEMS: TabBarItem[] = [
  { key: 'home', title: 'Accueil', icon: 'home' },
  { key: 'learn', title: 'Apprendre', icon: 'learn' },
  { key: 'review', title: 'Réviser', icon: 'review' },
];

function Bar({ activeIndex, onSelect }: { activeIndex: number; onSelect: (index: number) => void }) {
  const position = useSharedValue(activeIndex);
  return <FloatingTabBar items={ITEMS} activeIndex={activeIndex} position={position} onSelect={onSelect} />;
}

describe('FloatingTabBar', () => {
  test('annonce chaque section comme un onglet, l’active sélectionnée', async () => {
    await renderWithTheme(<Bar activeIndex={1} onSelect={jest.fn()} />);

    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Apprendre' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Accueil' })).not.toBeSelected();
  });

  test('toucher un onglet demande sa section', async () => {
    const onSelect = jest.fn();
    await renderWithTheme(<Bar activeIndex={0} onSelect={onSelect} />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Réviser' }));

    expect(onSelect).toHaveBeenCalledWith(2);
  });
});

const baseState = {
  key: 'tabs',
  index: 0,
  routeNames: ['home', 'learn', 'review'],
  routes: [{ key: 'learn-1', name: 'learn', params: undefined }],
  type: 'tab' as const,
  stale: false as const,
  routeKeySeq: 1,
  history: [],
  preloadedRouteKeys: [],
};

describe('sections jamais ouvertes', () => {
  test('ajoute les routes manquantes dans l’ordre et garde la section active', () => {
    const state = addMissingTabRoutes(baseState);

    expect(state.routes.map((route) => route.name)).toEqual(['home', 'learn', 'review']);
    expect(state.routes[state.index].key).toBe('learn-1');
  });

  test('ne touche pas un état déjà complet', () => {
    const full = addMissingTabRoutes(baseState);
    expect(addMissingTabRoutes(full)).toBe(full);
  });

  test('crée la fiche des sections manquantes, sous leur nom', () => {
    const describeRoute = jest.fn(({ name }: { name: string }) => `fiche ${name}`);
    const descriptors = addMissingTabDescriptors({ 'learn-1': 'fiche learn' }, baseState, describeRoute);

    expect(descriptors).toEqual({ 'learn-1': 'fiche learn', home: 'fiche home', review: 'fiche review' });
    expect(describeRoute).toHaveBeenCalledWith({ key: undefined, name: 'home' });
  });

  test('renvoie les mêmes fiches si rien ne manque', () => {
    const full = addMissingTabRoutes(baseState);
    const descriptors = { home: 'a' };
    expect(addMissingTabDescriptors(descriptors, full, jest.fn())).toBe(descriptors);
  });
});

describe('calcul du glissement', () => {
  const WIDTH = 400;

  test('borne une valeur', () => {
    expect(clampPage(-1, 0, 3)).toBe(0);
    expect(clampPage(5, 0, 3)).toBe(3);
    expect(clampPage(2, 0, 3)).toBe(2);
  });

  test('suit le doigt entre les pages et résiste au-delà des bords', () => {
    expect(resistPosition(1.4, 3)).toBe(1.4);
    expect(resistPosition(-0.4, 3)).toBeCloseTo(-0.1);
    expect(resistPosition(3.4, 3)).toBeCloseTo(3.1);
  });

  test('un glissement lent revient à la page la plus proche', () => {
    expect(targetPage(1, 1.3, 0, WIDTH, 3)).toBe(1);
    expect(targetPage(1, 1.6, 0, WIDTH, 3)).toBe(2);
  });

  test('un geste rapide change de page même sur une courte distance', () => {
    // Doigt vers la gauche (vitesse négative) : page suivante.
    expect(targetPage(1, 1.2, -2000, WIDTH, 3)).toBe(2);
    expect(targetPage(1, 0.8, 2000, WIDTH, 3)).toBe(0);
  });

  test('ne saute jamais plus d’une page, ni hors des bornes', () => {
    expect(targetPage(1, 2.9, -9000, WIDTH, 3)).toBe(2);
    expect(targetPage(0, -0.2, 9000, WIDTH, 3)).toBe(0);
    expect(targetPage(3, 3.2, -9000, WIDTH, 3)).toBe(3);
  });

  test('une seule page ou une largeur nulle : on reste sur place', () => {
    expect(targetPage(0, 0.4, -5000, WIDTH, 0)).toBe(0);
    expect(targetPage(2, 2.6, -5000, 0, 3)).toBe(2);
  });
});

describe('canSwipeFrom', () => {
  it('lets every section swipe unless it opted out', () => {
    expect(canSwipeFrom(undefined)).toBe(true);
    expect(canSwipeFrom({})).toBe(true);
    expect(canSwipeFrom({ swipeEnabled: true })).toBe(true);
    expect(canSwipeFrom({ swipeEnabled: false })).toBe(false);
  });
});
