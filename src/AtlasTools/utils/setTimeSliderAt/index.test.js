import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { setTimeSliderState, setVirtualDate } from '../../../ducks/timeslider';
import { updateEventFilter } from '../../../ducks/event-filter';

import setTimeSliderAt, { TIME_SLIDER_MOUNT_DELAY_MS } from './';

jest.mock('../../../ducks/event-filter', () => ({
  __esModule: true,
  ...jest.requireActual('../../../ducks/event-filter'),
  updateEventFilter: jest.fn(),
}));

const DATE_RANGE = { lower: '2026-11-20T00:00:00.000Z', upper: '2026-11-22T00:00:00.000Z' };

describe('AtlasTools - utils - setTimeSliderAt', () => {
  let state, toolContextMock;
  beforeEach(() => {
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
    updateEventFilter.mockImplementation((update) => {
      state = { ...state, data: { ...state.data, eventFilter: { filter: { ...state.data.eventFilter.filter, ...update.filter } } } };
      toolContextMock.setState(state);

      return { payload: update, type: 'UPDATE_EVENT_FILTER' };
    });
  });

  const resetSliderToRangeEnd = () => toolContextMock.setState({
    ...state,
    view: { ...state.view, timeSliderState: { active: true, virtualDate: DATE_RANGE.upper } },
  });

  test('sets the virtual date only once the slider has reset to the end of the new range', async () => {
    const setting = setTimeSliderAt(toolContextMock.store, { dateRange: DATE_RANGE, virtualDate: '2026-11-21T00:00:00.000Z' });

    expect(toolContextMock.store.getActions()).not.toContainEqual(setVirtualDate('2026-11-21T00:00:00.000Z'));

    resetSliderToRangeEnd();
    await setting;

    const actions = toolContextMock.store.getActions();
    expect(actions).toContainEqual(setTimeSliderState(true));
    expect(actions[actions.length - 1]).toEqual(setVirtualDate('2026-11-21T00:00:00.000Z'));
  });

  test('sets the virtual date at once when the open slider keeps its range', async () => {
    state = createAtlasToolsState({
      data: { eventFilter: { filter: { date_range: DATE_RANGE } } },
      view: { timeSliderState: { active: true, virtualDate: DATE_RANGE.upper } },
    });
    toolContextMock = createToolContextMock(state);

    await setTimeSliderAt(toolContextMock.store, { dateRange: DATE_RANGE, virtualDate: '2026-11-21T00:00:00.000Z' });

    expect(toolContextMock.store.getActions()).toContainEqual(setVirtualDate('2026-11-21T00:00:00.000Z'));
  });

  test('waits out the slider\'s mount when the range has no end', async () => {
    jest.useFakeTimers();

    const setting = setTimeSliderAt(toolContextMock.store, {
      dateRange: { lower: DATE_RANGE.lower, upper: null },
      virtualDate: '2026-11-21T00:00:00.000Z',
    });
    jest.advanceTimersByTime(TIME_SLIDER_MOUNT_DELAY_MS);
    await setting;

    expect(toolContextMock.store.getActions()).toContainEqual(setVirtualDate('2026-11-21T00:00:00.000Z'));
    jest.useRealTimers();
  });
});
