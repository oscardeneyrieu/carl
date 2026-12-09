import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import { Button } from '@/components/ui';
import { formatReminderTime, reminderTimeToDate } from '@/lib/reminders';

export interface ReminderTimeFieldProps {
  /** « HH:MM » */
  value: string;
  onChange: (value: string) => void;
}

/** Android : bouton qui ouvre la boîte de dialogue d'heure native (24 h). */
export function ReminderTimeDialogField({ value, onChange }: ReminderTimeFieldProps) {
  return (
    <Button
      title={value}
      variant="outline"
      icon="pencil"
      accessibilityLabel={`Heure du rappel, ${value}`}
      accessibilityHint="Choisir l’heure du rappel quotidien"
      onPress={() =>
        DateTimePickerAndroid.open({
          mode: 'time',
          is24Hour: true,
          value: reminderTimeToDate(value, new Date()),
          onChange: (event, picked) => {
            if (event.type === 'set' && picked) onChange(formatReminderTime(picked));
          },
        })
      }
    />
  );
}
