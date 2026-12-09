import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, type IconName } from '@/components/ui';
import { createThemedStyles, fontFamilies, palette, spacing, useTheme } from '@/theme';

/** Hauteur de la barre (pt) : assez pour des icônes de 26 pt et leur libellé, sans écraser l'écran. */
export const TAB_BAR_HEIGHT = 62;
const ICON_SIZE = 26;
const BAR_PADDING = 6;
const BAR_RADIUS = 22;
const ITEM_RADIUS = 16;
const BAR_MARGIN = spacing.lg;
const LABEL_SIZE = 11;
const LABEL_LINE_HEIGHT = 13;
/** Ombre brune à 35 % : la barre flotte au-dessus de l'écran. */
const BAR_SHADOW = `0 10px 24px ${palette.brown}59`;
/** Écart minimal sous la barre quand l'appareil n'a pas de zone de sécurité en bas. */
const MIN_BOTTOM_GAP = spacing.md;

export interface TabBarItem {
  key: string;
  title: string;
  icon: IconName;
}

export interface FloatingTabBarProps {
  items: readonly TabBarItem[];
  activeIndex: number;
  /** Position continue de la page (0 … n-1), suivie en direct pendant le glissement. */
  position: SharedValue<number>;
  onSelect: (index: number) => void;
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: BAR_MARGIN, paddingTop: spacing.sm },
  bar: {
    height: TAB_BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    borderCurve: 'continuous',
    padding: BAR_PADDING,
    flexDirection: 'row',
    boxShadow: BAR_SHADOW,
  },
  indicator: {
    position: 'absolute',
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    left: BAR_PADDING,
    borderRadius: ITEM_RADIUS,
    borderCurve: 'continuous',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: ITEM_RADIUS },
  label: { fontFamily: fontFamilies.uiBold, fontSize: LABEL_SIZE, lineHeight: LABEL_LINE_HEIGHT },
});

const useBarStyles = createThemedStyles((c) => ({
  wrap: { backgroundColor: c.background },
  bar: { backgroundColor: c.tabBar },
  indicator: { backgroundColor: c.accent },
}));

/**
 * Barre de menu flottante, détachée du bas de l'écran. La pastille violette de l'onglet
 * actif suit le doigt pendant un glissement entre sections.
 */
export function FloatingTabBar({ items, activeIndex, position, onSelect }: FloatingTabBarProps) {
  const barStyles = useBarStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [itemWidth, setItemWidth] = useState(0);

  const onLayout = (event: LayoutChangeEvent) => {
    setItemWidth((event.nativeEvent.layout.width - BAR_PADDING * 2) / Math.max(items.length, 1));
  };
  const indicatorStyle = useAnimatedStyle(() => ({
    width: itemWidth,
    transform: [{ translateX: position.get() * itemWidth }],
  }));

  return (
    <View style={[styles.wrap, barStyles.wrap, { paddingBottom: Math.max(insets.bottom, MIN_BOTTOM_GAP) }]}>
      <View style={[styles.bar, barStyles.bar]} accessibilityRole="tablist" onLayout={onLayout}>
        {itemWidth > 0 ? (
          <Animated.View
            style={[styles.indicator, barStyles.indicator, indicatorStyle]}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        ) : null}
        {items.map((item, index) => {
          const selected = index === activeIndex;
          const tint = selected ? colors.onAccent : colors.onTabBar;
          return (
            <Pressable
              key={item.key}
              style={styles.item}
              onPress={() => onSelect(index)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.title}
            >
              <Icon name={item.icon} size={ICON_SIZE} color={tint} strokeWidth={selected ? 2.4 : 2} />
              <AppText style={[styles.label, { color: tint }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {item.title}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
