import * as Haptics from 'expo-haptics';
import {
  createStandardRouterNavigator,
  TabRouter,
  unstable_useReconcileTabHistory,
  type NavigatorContentProps,
} from 'expo-router';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { IconName } from '@/components/ui';
import { easings } from '@/theme';

import { FloatingTabBar } from './floating-tab-bar';
import { canSwipeFrom, resistPosition, targetPage } from './swipe-math';
import { addMissingTabDescriptors, addMissingTabRoutes } from './tab-placeholders';

export interface SwipeTabOptions {
  title?: string;
  icon?: IconName;
  /** `false` : la section garde ses gestes horizontaux (le graphe de l'Accueil) ; on en sort par la barre. */
  swipeEnabled?: boolean;
}

type SwipeTabsContentProps = NavigatorContentProps<SwipeTabOptions>;

/** Glissement d'une section à l'autre : sortie franche, sous les 300 ms. */
const SLIDE_TIMING = { duration: 280, easing: easings.out, reduceMotion: ReduceMotion.System };
/** Le geste ne démarre qu'à l'horizontale : le défilement vertical des pages reste prioritaire. */
const ACTIVATE_X = 18;
const FAIL_Y = 14;

const styles = StyleSheet.create({
  root: { flex: 1 },
  viewport: { flex: 1, overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row' },
});

/**
 * Sections côte à côte : on passe de l'une à l'autre en glissant à gauche ou à droite,
 * ou en touchant la barre de menu (la page glisse jusqu'à la section choisie).
 */
function SwipeTabsContent({ state, descriptors, actions }: SwipeTabsContentProps) {
  unstable_useReconcileTabHistory();
  const { width } = useWindowDimensions();
  const index = state.index;
  const last = state.routes.length - 1;
  const position = useSharedValue(index);
  const dragStart = useSharedValue(index);
  // Page vers laquelle la position se dirige déjà : après un glissement, on ne relance pas l'animation.
  const heading = useSharedValue(index);

  useEffect(() => {
    if (heading.get() === index) return;
    heading.set(index);
    position.set(withTiming(index, SLIDE_TIMING));
  }, [index, position, heading]);

  const select = useCallback(
    (target: number) => {
      const route = state.routes[target];
      if (!route || target === index) return;
      Haptics.selectionAsync().catch(() => undefined);
      actions.navigate(route.name);
    },
    [actions, index, state.routes],
  );

  const swipeEnabled = canSwipeFrom(descriptors[state.routes[index]?.key]?.options);
  const pan = Gesture.Pan()
    .enabled(swipeEnabled)
    .activeOffsetX([-ACTIVATE_X, ACTIVATE_X])
    .failOffsetY([-FAIL_Y, FAIL_Y])
    .onBegin(() => {
      dragStart.set(position.get());
    })
    .onUpdate((event) => {
      if (width > 0) position.set(resistPosition(dragStart.get() - event.translationX / width, last));
    })
    .onEnd((event, success) => {
      // Geste annulé (un autre a pris la main) : retour à la page de départ.
      const target = success
        ? targetPage(dragStart.get(), position.get(), event.velocityX, width, last)
        : Math.round(dragStart.get());
      heading.set(target);
      position.set(withTiming(target, SLIDE_TIMING));
      if (success) scheduleOnRN(select, target);
    });

  const rowStyle = useAnimatedStyle(() => ({
    width: width * (last + 1),
    transform: [{ translateX: -position.get() * width }],
  }));

  const items = state.routes.map((route) => {
    const options = descriptors[route.key].options;
    return { key: route.key, title: options.title ?? route.name, icon: options.icon ?? 'home' };
  });

  return (
    <View style={styles.root}>
      <GestureDetector gesture={pan}>
        <View style={styles.viewport}>
          <Animated.View style={[styles.row, rowStyle]}>
            {state.routes.map((route, routeIndex) => {
              const focused = routeIndex === index;
              return (
                <View
                  key={route.name}
                  style={{ width }}
                  accessibilityElementsHidden={!focused}
                  importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
                >
                  {descriptors[route.key].render()}
                </View>
              );
            })}
          </Animated.View>
        </View>
      </GestureDetector>
      <FloatingTabBar items={items} activeIndex={index} position={position} onSelect={select} />
    </View>
  );
}

/** Navigateur d'onglets de Carl : pages glissées et barre de menu flottante. */
export const SwipeTabs = createStandardRouterNavigator(SwipeTabsContent, TabRouter, {
  processDescriptors: addMissingTabDescriptors,
  processState: addMissingTabRoutes,
});
