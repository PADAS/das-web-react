import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { act, createEvent, fireEvent, render, screen, waitFor } from '../test-utils';
import {
  BREAKPOINTS,
  EXPANDED_VERTICAL_NAV_WIDTH_PIXELS,
  SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS,
  SIDEBAR_WIDTH_PIXELS,
  TIME_SLIDER_ID,
  TIME_SLIDER_MAP_CONTROL_ID,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../constants';
import {
  clearVirtualDate,
  setVirtualDate,
  setTimeSliderState,
} from '../ducks/timeslider';
import { mockStore } from '../__test-helpers/MockStore';
import { resetGlobalDateRange } from '../ducks/global-date-range';

import TimeSlider, { FRAME_INTERVAL_MS } from '.';

jest.mock('../ducks/timeslider', () => ({
  ...jest.requireActual('../ducks/timeslider'),
  clearVirtualDate: jest.fn(),
  setVirtualDate: jest.fn(),
  setTimeSliderState: jest.fn(),
}));

jest.mock('../ducks/global-date-range', () => ({
  __esModule: true,
  ...jest.requireActual('../ducks/global-date-range'),
  resetGlobalDateRange: jest.fn(),
}));

describe('TimeSlider', () => {
  let store;
  beforeEach(() => {
    clearVirtualDate.mockImplementation(() => () => {});
    setTimeSliderState.mockImplementation(() => () => {});
    setVirtualDate.mockImplementation(() => () => {});
    resetGlobalDateRange.mockImplementation(() => () => {});

    BREAKPOINTS.screenIsExtraLargeWidth.matches = true;
    BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = true;

    store = {
      data: {
        eventFilter: {
          filter: {
            date_range: {
              lower: '2020-01-01T06:00:00.000Z',
              upper: null,
            },
          },
        },
      },
      view: {
        sideBar: { isNavigationMenuExpanded: false },
        timeSliderState: {
          virtualDate: null,
        },
        userPreferences: {},
      },
    };
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const renderTimeSlider = (props, { initialEntries } = {}) => render(
    <Provider store={mockStore(store)}>
      <TimeSlider {...props} />
    </Provider>,
    { initialEntries }
  );

  test('sets the virtual date to the event filter end date when the range ends at a date', () => {
    const upper = '2020-02-01T06:00:00.000Z';
    store.data.eventFilter.filter.date_range.upper = upper;

    renderTimeSlider();

    expect(setVirtualDate).toHaveBeenCalledWith(upper);
  });

  test('does not set a virtual date when the range ends at the present', () => {
    store.data.eventFilter.filter.date_range.upper = null;

    renderTimeSlider();

    expect(setVirtualDate).not.toHaveBeenCalled();
    expect(clearVirtualDate).toHaveBeenCalled();
  });

  test('marks its wrapper with the id the map is framed around', () => {
    renderTimeSlider();

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveAttribute('id', TIME_SLIDER_ID);
  });

  test('has no sidebar offset when no sidebar tab is open', () => {
    renderTimeSlider(undefined, { initialEntries: ['/'] });

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveStyle({ '--sidebar-offset': '0px' });
  });

  test('offsets for the sidebar width when a tab is open', () => {
    renderTimeSlider(undefined, { initialEntries: ['/events'] });

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveStyle({
      '--sidebar-offset': `${SIDEBAR_WIDTH_PIXELS + VERTICAL_NAV_RAIL_WIDTH_PIXELS}px`,
    });
  });

  test('offsets for the wider detail view width when an item is open', () => {
    renderTimeSlider(undefined, { initialEntries: ['/events/some-event-id'] });

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveStyle({
      '--sidebar-offset': `${SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS + VERTICAL_NAV_RAIL_WIDTH_PIXELS}px`,
    });
  });

  test('offsets for the expanded main menu instead of the rail when a tab is open', () => {
    store.view.sideBar.isNavigationMenuExpanded = true;

    renderTimeSlider(undefined, { initialEntries: ['/events'] });

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveStyle({
      '--sidebar-offset': `${SIDEBAR_WIDTH_PIXELS + EXPANDED_VERTICAL_NAV_WIDTH_PIXELS}px`,
    });
  });

  test('offsets for the expanded main menu when no tab is open', () => {
    store.view.sideBar.isNavigationMenuExpanded = true;

    renderTimeSlider(undefined, { initialEntries: ['/'] });

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveStyle({
      '--sidebar-offset': `${EXPANDED_VERTICAL_NAV_WIDTH_PIXELS}px`,
    });
  });

  test('has no sidebar offset below the medium layout breakpoint, regardless of the URL', () => {
    BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;

    renderTimeSlider(undefined, { initialEntries: ['/events/some-event-id'] });

    expect(screen.getByTestId('timeSlider-wrapper')).toHaveStyle({ '--sidebar-offset': '0px' });
  });

  test('hides the speed and close controls, but keeps the slider, play button, date range button and time, when a sidebar tab is open', () => {
    renderTimeSlider(undefined, { initialEntries: ['/events'] });

    expect(screen.getByRole('slider', { name: 'Timeslider' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Change date range' })).toBeVisible();
    expect(screen.getByRole('time')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Open playback speed options' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close timeslider' })).toBeNull();
  });

  test('hides the other controls when a sidebar detail view is open, but keeps the play button', () => {
    renderTimeSlider(undefined, { initialEntries: ['/events/some-event-id'] });

    expect(screen.getByRole('slider', { name: 'Timeslider' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Open playback speed options' })).toBeNull();
  });

  test('keeps showing the other controls when no sidebar tab is open', () => {
    renderTimeSlider(undefined, { initialEntries: ['/'] });

    expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close timeslider' })).toBeVisible();
  });

  test('keeps showing the other controls while only the main menu is expanded on extra large screens', () => {
    store.view.sideBar.isNavigationMenuExpanded = true;

    renderTimeSlider(undefined, { initialEntries: ['/'] });

    expect(screen.getByRole('button', { name: 'Open playback speed options' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close timeslider' })).toBeVisible();
  });

  test('hides the speed and close controls while only the main menu is expanded below extra large screens', () => {
    BREAKPOINTS.screenIsExtraLargeWidth.matches = false;
    store.view.sideBar.isNavigationMenuExpanded = true;

    renderTimeSlider(undefined, { initialEntries: ['/'] });

    expect(screen.getByRole('slider', { name: 'Timeslider' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Open playback speed options' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close timeslider' })).toBeNull();
  });

  test('keeps showing the other controls below extra large screens while the main menu is collapsed', () => {
    BREAKPOINTS.screenIsExtraLargeWidth.matches = false;

    renderTimeSlider(undefined, { initialEntries: ['/'] });

    expect(screen.getByRole('button', { name: 'Close timeslider' })).toBeVisible();
  });

  test('keeps showing the other controls when a sidebar tab is open below the medium layout breakpoint, since the CSS media queries already hide them there', () => {
    BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;

    renderTimeSlider(undefined, { initialEntries: ['/events'] });

    expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close timeslider' })).toBeVisible();
  });

  test('shows the play button', async () => {
    renderTimeSlider();

    const playButton = screen.getByRole('button', { name: 'Play timeslider' });

    expect(playButton).toBeVisible();
    expect(playButton).toHaveAttribute('title', 'Play timeslider');
  });

  test('starts playing when the user clicks the play button', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderTimeSlider();

    await user.click(screen.getByRole('button', { name: 'Play timeslider' }));

    expect(screen.getByRole('button', { name: 'Stop timeslider' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Play timeslider' })).toBeNull();
  });

  test('shows the stop button', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderTimeSlider();

    await user.click(screen.getByRole('button', { name: 'Play timeslider' }));

    const stopButton = screen.getByRole('button', { name: 'Stop timeslider' });

    expect(stopButton).toBeVisible();
    expect(stopButton).toHaveAttribute('title', 'Stop timeslider');
  });

  test('stops playing when the user clicks the stop button', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderTimeSlider();

    await user.click(screen.getByRole('button', { name: 'Play timeslider' }));
    await user.click(screen.getByRole('button', { name: 'Stop timeslider' }));

    expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Stop timeslider' })).toBeNull();
  });

  test('shows the speed button', async () => {
    renderTimeSlider();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    expect(speedButton).toBeVisible();
    expect(speedButton).toHaveTextContent('1x');
    expect(speedButton).toHaveAttribute('title', 'Open playback speed options');
  });

  test('opens the speed menu when the user clicks the speed button', async () => {
    renderTimeSlider();

    expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    expect(speedButton).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(speedButton);

    expect(screen.getByRole('menu', { name: 'Playback speed options' })).toBeVisible();
    expect(speedButton).toHaveAttribute('aria-expanded', 'true');
  });

  test('closes the speed menu', async () => {
    renderTimeSlider();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    await userEvent.click(speedButton);

    expect(screen.getByRole('menu', { name: 'Playback speed options' })).toBeVisible();

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull();
    expect(speedButton).toHaveFocus();
  });

  test('closes the speed menu with the tab key, giving the focus back to its button without trapping it', async () => {
    renderTimeSlider();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    await userEvent.click(speedButton);

    const speedMenu = screen.getByRole('menu', { name: 'Playback speed options' });
    const tabKeyDown = createEvent.keyDown(speedMenu, { key: 'Tab' });

    fireEvent(speedMenu, tabKeyDown);

    expect(tabKeyDown.defaultPrevented).toBe(false);
    await waitFor(() => expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull());
    expect(speedButton).toHaveFocus();
  });

  test('closes the speed menu when compact mode is entered, so it cannot reappear open once compact mode ends', async () => {
    BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;

    renderTimeSlider(undefined, { initialEntries: ['/events'] });

    await userEvent.click(screen.getByRole('button', { name: 'Open playback speed options' }));

    expect(screen.getByRole('menu', { name: 'Playback speed options' })).toBeVisible();

    BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = true;
    fireEvent(window, new Event('resize'));

    expect(screen.queryByRole('button', { name: 'Open playback speed options' })).toBeNull();

    BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;
    fireEvent(window, new Event('resize'));

    expect(screen.getByRole('button', { name: 'Open playback speed options' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull();
  });

  test('shows the speed menu header', async () => {
    renderTimeSlider();

    await userEvent.click(screen.getByRole('button', { name: 'Open playback speed options' }));

    expect(screen.getByText('Playback Speed')).toBeVisible();
  });

  test('shows the speed menu options', async () => {
    renderTimeSlider();

    await userEvent.click(screen.getByRole('button', { name: 'Open playback speed options' }));

    const options = screen.getAllByRole('menuitemradio');

    expect(options).toHaveLength(6);

    ['0.5x', '0.75x', '1x', '1.25x', '1.5x', '2x'].forEach((speedLabel) => {
      const option = screen.getByRole('menuitemradio', { name: `Set playback speed to ${speedLabel}` });

      expect(option).toBeVisible();
      expect(option).toHaveAttribute('title', `Set playback speed to ${speedLabel}`);
    });
  });

  test('navigates the speed menu options when the user uses the keyboard', async () => {
    renderTimeSlider();

    await userEvent.click(screen.getByRole('button', { name: 'Open playback speed options' }));

    expect(await screen.findByRole('menu', { name: 'Playback speed options' })).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 0.5x' })).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 0.75x' })).toHaveFocus();

    await userEvent.keyboard('{ArrowUp}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 0.5x' })).toHaveFocus();

    await userEvent.keyboard('{Home}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 0.5x' })).toHaveFocus();

    await userEvent.keyboard('{End}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 2x' })).toHaveFocus();
  });

  test('selects the speed menu option when the user clicks it', async () => {
    renderTimeSlider();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    await userEvent.click(speedButton);

    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Set playback speed to 2x' }));

    expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull();
    expect(speedButton).toHaveTextContent('2x');
    expect(speedButton).toHaveFocus();
  });

  test('selects the speed menu option when the user presses the Enter key', async () => {
    renderTimeSlider();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    await userEvent.click(speedButton);

    await userEvent.keyboard('{End}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 2x' })).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull();
    expect(speedButton).toHaveTextContent('2x');
    expect(speedButton).toHaveFocus();
  });

  test('selects the speed menu option when the user presses the Space key', async () => {
    renderTimeSlider();

    const speedButton = screen.getByRole('button', { name: 'Open playback speed options' });

    await userEvent.click(speedButton);

    await userEvent.keyboard('{End}');

    expect(screen.getByRole('menuitemradio', { name: 'Set playback speed to 2x' })).toHaveFocus();

    await userEvent.keyboard(' ');

    expect(screen.queryByRole('menu', { name: 'Playback speed options' })).toBeNull();
    expect(speedButton).toHaveTextContent('2x');
    expect(speedButton).toHaveFocus();
  });

  test('shows a check icon in the selected speed menu option', async () => {
    renderTimeSlider();

    await userEvent.click(screen.getByRole('button', { name: 'Open playback speed options' }));

    const selectedOption = screen.getByRole('menuitemradio', { name: 'Set playback speed to 1x' });

    expect(selectedOption).toHaveAttribute('aria-checked', 'true');
    expect(selectedOption.querySelector('svg')).toBeInTheDocument();

    const unselectedOption = screen.getByRole('menuitemradio', { name: 'Set playback speed to 0.5x' });

    expect(unselectedOption).toHaveAttribute('aria-checked', 'false');
    expect(unselectedOption.querySelector('svg')).toBeNull();
  });

  test('shows the virtual date and time', async () => {
    store.view.timeSliderState.virtualDate = '2020-06-15T12:00:00.000Z';

    renderTimeSlider();

    const time = screen.getByRole('time');

    expect(time).toBeVisible();
    expect(time).toHaveAttribute('datetime', '2020-06-15T12:00:00.000Z');
  });

  test('shows the slider', async () => {
    renderTimeSlider();

    const timeSlider = screen.getByRole('slider', { name: 'Timeslider' });

    expect(timeSlider).toBeVisible();
    expect(timeSlider).toHaveAttribute('aria-valuetext');
    expect(timeSlider).toHaveAttribute('max', '1');
    expect(timeSlider).toHaveAttribute('min', '0');
    expect(timeSlider).toHaveAttribute('step', 'any');
    expect(timeSlider).toHaveAttribute('type', 'range');
  });

  test('changes the slider value when the user drags the slider', async () => {
    renderTimeSlider();

    expect(setVirtualDate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('slider', { name: 'Timeslider' }), { target: { value: '0.5' } });

    expect(setVirtualDate).toHaveBeenCalledTimes(1);
  });

  test('pauses the playback when the user changes the slider value', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderTimeSlider();

    await user.click(screen.getByRole('button', { name: 'Play timeslider' }));

    expect(screen.getByRole('button', { name: 'Stop timeslider' })).toBeVisible();

    fireEvent.change(screen.getByRole('slider', { name: 'Timeslider' }), { target: { value: '0.5' } });

    expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Stop timeslider' })).toBeNull();
  });

  test('shows the slider labels', async () => {
    store.data.eventFilter.filter.date_range.upper = '2020-12-31T23:59:59.000Z';
    renderTimeSlider();

    const endDateLabel = screen.getByTestId('timeSlider-endDate');

    expect(screen.getByTestId('timeSlider-startDate')).toBeVisible();
    expect(endDateLabel).toBeVisible();
    expect(endDateLabel).not.toHaveTextContent('Now');
  });

  test('shows the slider labels when there is no upper date range', async () => {
    renderTimeSlider();

    const endDateLabel = screen.getByTestId('timeSlider-endDate');

    expect(endDateLabel).toBeVisible();
    expect(endDateLabel).toHaveTextContent('Now');
  });

  test('shows the date range button', async () => {
    renderTimeSlider();

    const changeDateRangeButton = screen.getByRole('button', { name: 'Change date range' });

    expect(changeDateRangeButton).toBeInTheDocument();
  });

  test('opens and closes the date range popover from the date range button', async () => {
    renderTimeSlider();

    const dateRangeButton = screen.getByRole('button', { name: 'Change date range' });

    expect(dateRangeButton).toHaveAttribute('aria-expanded', 'false');
    expect(dateRangeButton).not.toHaveAttribute('aria-controls');

    await userEvent.click(dateRangeButton);

    const dateRangePopover = await screen.findByRole('dialog', { name: 'Date Range' });

    expect(dateRangeButton).toHaveAttribute('aria-expanded', 'true');
    expect(dateRangeButton).toHaveAttribute('aria-controls', dateRangePopover.id);
    expect(dateRangePopover).toBeVisible();

    await userEvent.click(dateRangeButton);

    expect(dateRangeButton).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes the date range popover and restores focus when the user presses escape', async () => {
    renderTimeSlider();

    const dateRangeButton = screen.getByRole('button', { name: 'Change date range' });

    await userEvent.click(dateRangeButton);

    expect(await screen.findByRole('dialog', { name: 'Date Range' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');

    expect(dateRangeButton).toHaveAttribute('aria-expanded', 'false');
    expect(dateRangeButton).toHaveFocus();
  });

  test('resets the date range from the date range popover', async () => {
    renderTimeSlider();

    await userEvent.click(screen.getByRole('button', { name: 'Change date range' }));

    expect(resetGlobalDateRange).not.toHaveBeenCalled();

    await userEvent.click(await screen.findByRole('button', { name: 'Reset date filters' }));

    expect(resetGlobalDateRange).toHaveBeenCalledTimes(1);
  });

  test('shows the close button', async () => {
    renderTimeSlider();

    const closeTimeSliderButton = screen.getByRole('button', { name: 'Close timeslider' });

    expect(closeTimeSliderButton).toBeVisible();
    expect(closeTimeSliderButton).toHaveAttribute('title', 'Close timeslider');
  });

  test('closes the time slider when the user clicks the close button', async () => {
    renderTimeSlider();

    expect(setTimeSliderState).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Close timeslider' }));

    expect(setTimeSliderState).toHaveBeenCalledTimes(1);
    expect(setTimeSliderState).toHaveBeenCalledWith(false);
  });

  test('gives the focus back to its map control when the user closes the time slider', async () => {
    render(<>
      <button id={TIME_SLIDER_MAP_CONTROL_ID} type="button">Time slider control</button>

      <Provider store={mockStore(store)}>
        <TimeSlider />
      </Provider>
    </>);

    await userEvent.click(screen.getByRole('button', { name: 'Close timeslider' }));

    expect(screen.getByRole('button', { name: 'Time slider control' })).toHaveFocus();
  });

  test('resets the virtual date to the end of the range and pauses the playback when the event filter date range is changed', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    const { rerender } = renderTimeSlider();

    await user.click(screen.getByRole('button', { name: 'Play timeslider' }));

    expect(screen.getByRole('button', { name: 'Stop timeslider' })).toBeVisible();
    expect(clearVirtualDate).toHaveBeenCalledTimes(1);

    rerender(
      <Provider store={mockStore({
        ...store,
        data: {
          ...store.data,
          eventFilter: {
            filter: {
              date_range: {
                lower: '2021-01-01T06:00:00.000Z',
                upper: null,
              },
            },
          },
        },
      })}>
        <TimeSlider />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Play timeslider' })).toBeInTheDocument();
    });

    expect(clearVirtualDate).toHaveBeenCalledTimes(2);
  });

  test('automatically advances the virtual date by intervals when the playback is active', async () => {
    jest.useFakeTimers();

    store.data.eventFilter.filter.date_range.upper = '2020-12-31T23:59:59.000Z';
    store.view.timeSliderState.virtualDate = '2020-06-15T12:00:00.000Z';
    renderTimeSlider();

    // Mounting parks the handle at the range end; playback is what moves it from there.
    setVirtualDate.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Play timeslider' }));

    expect(setVirtualDate).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(FRAME_INTERVAL_MS);
    });

    expect(setVirtualDate).toHaveBeenCalledTimes(1);

    act(() => {
      jest.advanceTimersByTime(FRAME_INTERVAL_MS);
    });

    expect(setVirtualDate).toHaveBeenCalledTimes(2);
  });
});
