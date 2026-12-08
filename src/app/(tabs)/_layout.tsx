import { NativeTabs } from 'expo-router/native-tabs';

import { fontFamilies, useTheme } from '@/theme';

/** Quatre onglets natifs. Pas d'animation entre onglets : ce sont des pairs, pas une hiérarchie. */
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <NativeTabs
      backgroundColor={colors.background}
      tintColor={colors.text}
      indicatorColor={colors.raised}
      iconColor={{ default: colors.textSecondary, selected: colors.text }}
      labelStyle={{
        default: { fontFamily: fontFamilies.ui, color: colors.textSecondary },
        selected: { fontFamily: fontFamilies.uiBold, color: colors.text },
      }}
    >
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>Accueil</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="learn">
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
        <NativeTabs.Trigger.Label>Apprendre</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="review">
        <NativeTabs.Trigger.Icon sf="arrow.triangle.2.circlepath" md="autorenew" />
        <NativeTabs.Trigger.Label>Réviser</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="import">
        <NativeTabs.Trigger.Icon sf={{ default: 'plus.square', selected: 'plus.square.fill' }} md="add_box" />
        <NativeTabs.Trigger.Label>Importer</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
