import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui';
import { isReminderTime } from '@/lib/reminders';
import { borders, createThemedStyles, fontFamilies, layout, spacing, typeScale } from '@/theme';

import type { ReminderTimeFieldProps } from './reminder-time-dialog';

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  input: {
    ...typeScale.body,
    fontFamily: fontFamilies.ui,
    borderWidth: borders.rule,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
  },
});

const useInputStyles = createThemedStyles((c) => ({
  input: { borderColor: c.text, color: c.text, backgroundColor: c.background },
}));

/** Web : pas de sélecteur natif, un champ « HH:MM » validé à la sortie du champ (sinon l'heure enregistrée revient). */
export function ReminderTimeField({ value, onChange }: ReminderTimeFieldProps) {
  const inputStyles = useInputStyles();
  const [draft, setDraft] = useState(value);
  const invalid = !isReminderTime(draft);

  const commit = () => {
    if (invalid) setDraft(value);
    else if (draft !== value) onChange(draft);
  };

  return (
    <View style={styles.root}>
      <TextInput
        accessibilityLabel="Heure du rappel"
        value={draft}
        onChangeText={setDraft}
        onBlur={commit}
        onSubmitEditing={commit}
        placeholder="08:00"
        maxLength={5}
        inputMode="numeric"
        style={[styles.input, inputStyles.input]}
      />
      {invalid ? <AppText tone="secondary">Format attendu : HH:MM, par exemple 08:00.</AppText> : null}
    </View>
  );
}
