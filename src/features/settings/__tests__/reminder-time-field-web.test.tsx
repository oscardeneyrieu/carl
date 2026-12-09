import { fireEvent, screen } from '@testing-library/react-native';

import { ReminderTimeField } from '@/features/settings/reminder-time-field.web';
import { renderWithTheme } from '@/test-utils/render';

describe('ReminderTimeField (web)', () => {
  it('saves a valid time when leaving the field', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<ReminderTimeField value="08:00" onChange={onChange} />);
    const input = screen.getByLabelText('Heure du rappel');

    await fireEvent.changeText(input, '19:45');
    await fireEvent(input, 'blur');

    expect(onChange).toHaveBeenCalledWith('19:45');
  });

  it('explains the format, then restores the saved time when leaving an invalid entry', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<ReminderTimeField value="08:00" onChange={onChange} />);
    const input = screen.getByLabelText('Heure du rappel');

    await fireEvent.changeText(input, '25:00');
    expect(screen.getByText(/Format attendu : HH:MM/)).toBeTruthy();
    await fireEvent(input, 'blur');

    expect(onChange).not.toHaveBeenCalled();
    expect(input.props.value).toBe('08:00');
    expect(screen.queryByText(/Format attendu/)).toBeNull();
  });
});
