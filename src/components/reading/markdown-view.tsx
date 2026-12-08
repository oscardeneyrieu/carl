import { StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/ui';
import { parseMarkdown, type Inline } from '@/lib/markdown';
import { borders, createThemedStyles, fontFamilies, spacing, typeScale } from '@/theme';

export interface MarkdownViewProps {
  markdown: string;
}

const LIST_MARKER_WIDTH = 24;

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  heading: { ...typeScale.readingTitle, fontSize: 21, lineHeight: 27 },
  bold: { fontFamily: fontFamilies.readingStrong },
  italic: { fontStyle: 'italic' },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row' },
  marker: { width: LIST_MARKER_WIDTH },
  itemText: { flex: 1 },
  quote: { borderLeftWidth: borders.rule, paddingLeft: spacing.lg },
});

const useMarkdownStyles = createThemedStyles((c) => ({
  quote: { borderLeftColor: c.lineStrong },
}));

/**
 * Segments d'un bloc : Text imbriqué sans style propre, il hérite de la taille et de la
 * couleur du bloc (titre, citation…) et n'ajoute que le gras ou l'italique.
 */
function Inlines({ inlines }: { inlines: readonly Inline[] }) {
  return inlines.map((inline, index) => (
    <Text key={index} style={[inline.bold && styles.bold, inline.italic && styles.italic]}>
      {inline.text}
    </Text>
  ));
}

/** Texte d'une partie : Literata 18 pt, titres, listes et citations. */
export function MarkdownView({ markdown }: MarkdownViewProps) {
  const themed = useMarkdownStyles();
  return (
    <View style={styles.root}>
      {parseMarkdown(markdown).map((block, index) => {
        switch (block.type) {
          case 'heading':
            return (
              <AppText key={index} variant="readingTitle" style={styles.heading} accessibilityRole="header">
                <Inlines inlines={block.inlines} />
              </AppText>
            );
          case 'quote':
            return (
              <View key={index} style={[styles.quote, themed.quote]}>
                <AppText variant="reading" tone="secondary">
                  <Inlines inlines={block.inlines} />
                </AppText>
              </View>
            );
          case 'list':
            return (
              <View key={index} style={styles.list} accessibilityRole="list">
                {block.items.map((item, itemIndex) => (
                  <View key={itemIndex} style={styles.item}>
                    <AppText variant="reading" style={styles.marker} aria-hidden={!block.ordered}>
                      {block.ordered ? `${itemIndex + 1}.` : '–'}
                    </AppText>
                    <AppText variant="reading" style={styles.itemText}>
                      <Inlines inlines={item} />
                    </AppText>
                  </View>
                ))}
              </View>
            );
          default:
            return (
              <AppText key={index} variant="reading">
                <Inlines inlines={block.inlines} />
              </AppText>
            );
        }
      })}
    </View>
  );
}
