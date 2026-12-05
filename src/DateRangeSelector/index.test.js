import { subSeconds } from 'date-fns';

import userEvent from '@testing-library/user-event';

import { generateDaysAgoDate, setDisplayTimeZone } from '../utils/datetime';
import { render, screen, within } from '../test-utils';

import DateRangeSelector from './';

test('rendering without crashing', () => {
  expect(() => render(<DateRangeSelector />)).not.toThrow();
});

describe('presets', () => {
  describe('"yesterday"', () => {
    const dateRangePresetFn = jest.fn();
    let lastCall;
    let presetCallCount;

    beforeAll(async () => {
      render(<DateRangeSelector onClickDateRangePreset={dateRangePresetFn} showPresets={true} />);

      const yesterdayBtn = await screen.findByTestId('yesterday-btn');
      await userEvent.click(yesterdayBtn);

      presetCallCount = dateRangePresetFn.mock.calls.length;
      lastCall = dateRangePresetFn.mock.calls[0];
    });

    test('calls the preset handler once', () => {
      expect(presetCallCount).toEqual(1);
    });

    test('the lower value is the beginning of yesterday', () => {
      const { lower } = lastCall[0];

      expect(lower).toEqual(generateDaysAgoDate(1));
    });

    test('the upper value is the last second of yesterday', () => {
      const { upper } = lastCall[0];

      expect(upper).toEqual(subSeconds(generateDaysAgoDate(0), 1));
    });
  });
});

it('lets you add a class to the start date label', async () => {
  render(<DateRangeSelector startDateLabelClass='start-label-time-yeehaw' />);

  const label = await screen.findByTestId('dateRangeSelector-startLabel');
  expect(label).toHaveClass('start-label-time-yeehaw');
});

it('lets you add a class to the end date label', async () => {
  render(<DateRangeSelector endDateLabelClass='end-label-time-okay-whatever' />);

  const label = await screen.findByTestId('dateRangeSelector-endLabel');
  expect(label).toHaveClass('end-label-time-okay-whatever');
});

describe('with a display time zone', () => {
  beforeEach(() => {
    setDisplayTimeZone('America/Los_Angeles');
  });

  afterEach(() => {
    setDisplayTimeZone(null);
  });

  test('reads the changed start date as a date in the display time zone', async () => {
    const onStartDateChange = jest.fn();
    render(<DateRangeSelector
      endDate={new Date('2025-01-20T03:00:00Z')}
      onStartDateChange={onStartDateChange}
      startDate={new Date('2025-01-15T03:00:00Z')}
    />);

    within(screen.getByTestId('dateRangeSelector-startLabel')).getByRole('textbox', { name: 'Year' }).focus();
    await userEvent.keyboard('{ArrowDown}');

    expect(onStartDateChange.mock.calls[0][0].toISOString()).toBe('2024-01-15T03:00:00.000Z');
  });

  test('reads the changed end date as a date in the display time zone', async () => {
    const onEndDateChange = jest.fn();
    render(<DateRangeSelector
      endDate={new Date('2025-01-20T03:00:00Z')}
      maxDate={new Date('2030-01-01T00:00:00Z')}
      onEndDateChange={onEndDateChange}
      startDate={new Date('2025-01-15T03:00:00Z')}
    />);

    within(screen.getByTestId('dateRangeSelector-endLabel')).getByRole('textbox', { name: 'Year' }).focus();
    await userEvent.keyboard('{ArrowUp}');

    expect(onEndDateChange.mock.calls[0][0].toISOString()).toBe('2026-01-20T03:00:00.000Z');
  });
});
