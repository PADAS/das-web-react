import userEvent from '@testing-library/user-event';

import { render, screen } from '../../test-utils';
import { EMPTY_DATE_VALUE } from '../utils';
import { setDisplayTimeZone } from '../../utils/datetime';

import CalendarPopper from '.';

describe('DatePicker - CalendarPopper', () => {
  const onChange = jest.fn();
  const setIsOpen = jest.fn();

  const renderCalendarPopper = (props) => render(<CalendarPopper
    disabled={false}
    isOpen={false}
    maxDate={undefined}
    minDate={undefined}
    onChange={onChange}
    readOnly={false}
    setIsOpen={setIsOpen}
    value={EMPTY_DATE_VALUE}
    {...props}
  />);

  afterEach(() => {
    jest.restoreAllMocks();
    setDisplayTimeZone(null);
  });

  test('does not disable the calendar popper', async () => {
    renderCalendarPopper();

    expect(screen.getByLabelText('Open calendar')).not.toBeDisabled();
  });

  test('disables the calendar popper', async () => {
    renderCalendarPopper({ disabled: true });

    expect(screen.getByLabelText('Open calendar')).toBeDisabled();
  });

  test('opens the calendar', async () => {
    renderCalendarPopper();

    expect(setIsOpen).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Open calendar'));

    expect(setIsOpen).toHaveBeenCalledTimes(1);
    expect(setIsOpen).toHaveBeenCalledWith(true);
  });

  test('closes the calendar by clicking the button', async () => {
    renderCalendarPopper({ isOpen: true });

    expect(setIsOpen).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Open calendar'));

    expect(setIsOpen).toHaveBeenCalledTimes(1);
    expect(setIsOpen).toHaveBeenCalledWith(false);
  });

  test('closes the calendar by pressing escape', async () => {
    renderCalendarPopper({ isOpen: true });

    expect(setIsOpen).not.toHaveBeenCalled();

    await userEvent.keyboard('{escape}');

    expect(setIsOpen).toHaveBeenCalledTimes(1);
    expect(setIsOpen).toHaveBeenCalledWith(false);
  });

  test('changes the date when the user clicks an option from the calendar', async () => {
    renderCalendarPopper({ isOpen: true,  value: '2020-01-01' });

    expect(onChange).not.toHaveBeenCalled();
    expect(setIsOpen).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Choose Monday, January 13th, 2020'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('2020-01-13');
    expect(setIsOpen).toHaveBeenCalledTimes(1);
    expect(setIsOpen).toHaveBeenCalledWith(false);
  });

  test('highlights the range on the days its bounds fall on in the display time zone', async () => {
    setDisplayTimeZone('America/Los_Angeles');

    renderCalendarPopper({
      endDate: new Date('2026-04-16T03:00:00Z'),
      isOpen: true,
      selectsStart: true,
      startDate: new Date('2026-04-14T03:00:00Z'),
      value: '2026-04-13',
    });

    expect(screen.getByRole('gridcell', { name: /April 13th, 2026/ }))
      .toHaveClass('react-datepicker__day--range-start');
    expect(screen.getByRole('gridcell', { name: /April 15th, 2026/ }))
      .toHaveClass('react-datepicker__day--range-end');
    expect(screen.getByRole('gridcell', { name: /April 16th, 2026/ }))
      .not.toHaveClass('react-datepicker__day--in-range');
  });
});
