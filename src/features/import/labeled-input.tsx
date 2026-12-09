import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/ui';
import { borders, createThemedStyles, fontFamilies, layout, spacing, typeScale, useTheme } from '@/theme';

const TEXT_AREA_MIN_HEIGHT = 220;

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  input: {
    ...typeScale.body,
    fontFamily: fontFamilies.ui,
    borderWidth: borders.rule,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: layout.minTouchTarget,
  },
  textArea: { minHeight: TEXT_AREA_MIN_HEIGHT, textAlignVertical: 'top' },
});

const useInputStyles = createThemedStyles((c) => ({
  input: { borderColor: c.text, color: c.text, backgroundColor: c.background },
}));

interface LabeledInputProps extends Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'returnKeyType'> {
  /** Titre visible du champ, aussi lu par le lecteur d'écran. */
  label: string;
  nativeID: string;
  /** Grande zone de texte sur plusieurs lignes. */
  multiline?: boolean;
  /** Ligne d'aide sous le champ (ex. taille du texte). */
  caption?: string;
}

/** Champ de saisie de Carl : titre au-dessus, bordure au trait, couleurs du thème. */
export function LabeledInput({ label, nativeID, multiline = false, caption, ...input }: LabeledInputProps) {
  const { colors } = useTheme();
  const inputStyles = useInputStyles();
  return (
    <View style={styles.field}>
      <AppText variant="headline" nativeID={nativeID}>
        {label}
      </AppText>
      <TextInput
        {...input}
        accessibilityLabelledBy={nativeID}
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, multiline && styles.textArea, inputStyles.input]}
        multiline={multiline}
      />
      {caption ? (
        <AppText variant="caption" tone="secondary">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}
