import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { Button, EmptyState, IconButton, ScreenHeader } from '@/components/ui';
import { layout, spacing } from '@/theme';

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: spacing.xl },
});

/** Accueil provisoire : le graphe des sujets le remplacera. */
export function HomeScreen() {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <ScreenHeader title="Carl" right={<IconButton icon="gear" label="Réglages" onPress={() => router.push('/settings')} />} />
      <EmptyState
        icon="home"
        title="Le graphe de tes sujets arrive ici"
        message="En attendant, tes documents sont dans l’onglet Apprendre."
        actionLabel="Ouvrir Apprendre"
        onAction={() => router.navigate('/learn')}
      />
      <Button title="Galerie des composants" variant="ghost" onPress={() => router.push('/gallery')} />
    </ScrollView>
  );
}
