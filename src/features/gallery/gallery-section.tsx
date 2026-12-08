import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { borders, createThemedStyles, spacing } from '@/theme';

interface GallerySectionProps {
  title: string;
  note?: string;
  children: ReactNode;
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg, paddingTop: spacing.lg, borderTopWidth: borders.rule },
  head: { gap: spacing.xs },
});

const useSectionStyles = createThemedStyles((c) => ({
  root: { borderTopColor: c.text },
}));

export function GallerySection({ title, note, children }: GallerySectionProps) {
  const sectionStyles = useSectionStyles();
  return (
    <View style={[styles.root, sectionStyles.root]}>
      <View style={styles.head}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {note ? (
          <AppText variant="subhead" tone="secondary">
            {note}
          </AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}
