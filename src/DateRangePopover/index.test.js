import { useState } from 'react';
import { endOfToday } from 'date-fns';
import userEvent from '@testing-library/user-event';

import { render, screen, within } from '../test-utils';
import { TrackerContext } from '../utils/analytics';

import DateRangePopover, { OPEN_ENDS } from './';

describe('DateRangePopover', () => {
  let onChange, onClose, onReset, track;

  beforeEach(() => {
    onChange = jest.fn();
    onClose = jest.fn();
    onReset = jest.fn();
    track = jest.fn();
  });

  const DateRangePopoverWithTrigger = (props) => {
    const [trigger, setTrigger] = useState(null);

    return <>
      <button ref={setTrigger} type="button">Dates</button>

      {!!trigger && <DateRangePopover
        dateRange={{ lower: null, upper: null }}
        isModified={false}
        onChange={onChange}
        onClose={onClose}
        onReset={onReset}
        trigger={trigger}
        {...props}
      />}
    </>;
  };

  const renderDateRangePopover = (props) => render(
    <TrackerContext.Provider value={{ track }}>
      <DateRangePopoverWithTrigger {...props} />
    </TrackerContext.Provider>
  );

  const getDateInput = (dateFieldName, segmentName) => within(screen.getByRole('group', { name: dateFieldName }))
    .getByRole('textbox', { name: segmentName });

  test('describes a range with neither a start nor an end as any date', () => {
    renderDateRangePopover({ isStartDateRequired: false });

    expect(screen.getByText('Any date')).toBeVisible();
  });

  test('describes a range with only an end as running until that end', () => {
    renderDateRangePopover({
      dateRange: { lower: null, upper: new Date(2025, 0, 20, 8, 30).toISOString() },
      isStartDateRequired: false,
    });

    expect(screen.getByText('Until 20 Jan 25 08:30')).toBeVisible();
  });

  test('requires a start date by default', () => {
    renderDateRangePopover();

    expect(getDateInput('From', 'Year')).toBeRequired();
  });

  test('does not require a start date when told not to', () => {
    renderDateRangePopover({ isStartDateRequired: false });

    expect(getDateInput('From', 'Year')).not.toBeRequired();
  });

  test('leaves the start open when the user clears an optional start date', async () => {
    const dateRange = { lower: new Date(2025, 0, 15).toISOString(), upper: new Date(2025, 0, 20).toISOString() };
    renderDateRangePopover({ dateRange, isStartDateRequired: false });

    await userEvent.clear(getDateInput('From', 'Year'));
    await userEvent.clear(getDateInput('From', 'Month'));
    await userEvent.clear(getDateInput('From', 'Day'));

    expect(onChange).toHaveBeenLastCalledWith({ ...dateRange, lower: null });
    expect(track).toHaveBeenCalledWith('Clear start date filter');
  });

  test('describes an open end as now by default', () => {
    renderDateRangePopover();

    expect(screen.getByRole('group', { name: 'To' })).toHaveAccessibleDescription('Now');
  });

  test('describes an open end as the end of today when told to', () => {
    renderDateRangePopover({ openEnd: OPEN_ENDS.END_OF_TODAY });

    expect(screen.getByRole('group', { name: 'To' })).toHaveAccessibleDescription('End of today');
  });

  test('takes a range ending at the end of today as open only when its open end is the end of today', () => {
    const dateRange = { lower: null, upper: endOfToday().toISOString() };
    const { rerender } = renderDateRangePopover({ dateRange, openEnd: OPEN_ENDS.END_OF_TODAY });

    expect(getDateInput('To', 'Year')).toHaveValue('');

    rerender(<TrackerContext.Provider value={{ track }}>
      <DateRangePopoverWithTrigger dateRange={dateRange} />
    </TrackerContext.Provider>);

    expect(getDateInput('To', 'Year')).toHaveValue(String(new Date().getFullYear()));
  });

  test('offers to reset only when the range is modified', () => {
    const { rerender } = renderDateRangePopover();

    expect(screen.queryByRole('button', { name: 'Reset date filters' })).toBeNull();

    rerender(<TrackerContext.Provider value={{ track }}>
      <DateRangePopoverWithTrigger isModified />
    </TrackerContext.Provider>);

    expect(screen.getByRole('button', { name: 'Reset date filters' })).toBeVisible();
  });

  test('resets the range when the user clicks the reset button', async () => {
    renderDateRangePopover({ isModified: true });

    await userEvent.click(screen.getByRole('button', { name: 'Reset date filters' }));

    expect(onReset).toHaveBeenCalledTimes(1);
  });

  test('shows its children below the presets', () => {
    renderDateRangePopover({ children: <p>More settings</p> });

    expect(screen.getByText('More settings')).toBeVisible();
  });
});
