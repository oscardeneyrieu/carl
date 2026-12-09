import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

export interface ChoiceOption<T extends string | number> {
  value: T;
  label: string;
  /** Phrase affichée sous le groupe quand ce choix est actif. */
  description?: string;
}

export interface ChoiceGroupProps<T extends string | number> {
  /** Titre du groupe, annoncé comme en-tête. */
  label: string;
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  options: { gap: spacing.sm },
});

/** Choix unique parmi quelques options : le choix actif est coché et annoncé « sélectionné ». */
export function ChoiceGroup<T extends string | number>({ label, options, value, onChange }: ChoiceGroupProps<T>) {
  const description = options.find((option) => option.value === value)?.description;
  return (
    <View style={styles.root}>
      <AppText variant="headline" accessibilityRole="header">
        {label}
      </AppText>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => (
          <Button
            key={String(option.value)}
            title={option.label}
            variant="outline"
            accessibilityRole="radio"
            selected={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
      {description ? <AppText tone="secondary">{description}</AppText> : null}
    </View>
  );
}
