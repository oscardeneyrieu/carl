import DateTimePicker from '@react-native-community/datetimepicker';

import { formatReminderTime, reminderTimeToDate } from '@/lib/reminders';
import { useTheme } from '@/theme';

import type { ReminderTimeFieldProps } from './reminder-time-dialog';

/** iOS : sélecteur d'heure compact natif. */
export function ReminderTimeField({ value, onChange }: ReminderTimeFieldProps) {
  const { scheme } = useTheme();
  return (
    <DateTimePicker
      mode="time"
      display="compact"
      value={reminderTimeToDate(value, new Date())}
      themeVariant={scheme}
      accessibilityLabel="Heure du rappel"
      onChange={(_event, picked) => {
        if (picked) onChange(formatReminderTime(picked));
      }}
    />
  );
}
