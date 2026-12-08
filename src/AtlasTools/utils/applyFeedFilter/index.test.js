import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { setTimeSliderState } from '../../../ducks/timeslider';
import { STATUS_META_KEY, TOOL_STATUSES } from '../constants';
import { updateEventFilter } from '../../../ducks/event-filter';
import { updateGlobalDateRangeForSession } from '../../../ducks/global-date-range';

import applyFeedFilter from './';

const USER_DATE_RANGE = { lower: '2026-11-01T00:00:00.000Z', upper: null };

describe('AtlasTools - utils - applyFeedFilter', () => {
  let feed, state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    feed = {
      filterUpdate: updateEventFilter({ filter: { text: 'snare' } }),
      name: 'Events',
      otherName: 'Patrols',
      selectFilter: (storeState) => storeState.data.eventFilter,
      tab: 'events',
    };
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getState = () => toolContextMock.store.getState();

  test('sets the date range both feeds share, keeping its end when only since is given', async () => {
    const result = await applyFeedFilter(toolContextMock.context, { since: '2026-11-20T00:00:00.000Z' }, feed);

    expect(getState().data.eventFilter.filter.date_range).toEqual({ lower: '2026-11-20T00:00:00.000Z', upper: null });
    expect(getState().data.patrolFilter.filter.date_range).toEqual({ lower: '2026-11-20T00:00:00.000Z', upper: null });
    expect(getState().data.eventFilter.filter.text).toBe('snare');
    expect(result.content[0].text).toBe(
      'Set the Events filter, with the date range it shares with Patrols at 2026-11-20T00:00:00.000Z to now.'
    );
  });

  test('sets the date range as the user\'s own, which closing the time slider leaves', async () => {
    toolContextMock.store.dispatch(setTimeSliderState(true));
    toolContextMock.store.dispatch(updateGlobalDateRangeForSession({ lower: '2026-10-01T00:00:00.000Z', upper: null }));
    const dateRange = { lower: '2026-11-20T00:00:00.000Z', upper: '2026-11-21T00:00:00.000Z' };

    await applyFeedFilter(
      toolContextMock.context,
      { since: '2026-11-20T00:00:00.000Z', until: '2026-11-21T00:00:00.000Z' },
      feed
    );
    toolContextMock.store.dispatch(setTimeSliderState(false));

    expect(getState().data.eventFilter.filter.date_range).toEqual(dateRange);
    expect(getState().data.patrolFilter.filter.date_range).toEqual(dateRange);
  });

  test('keeps the user\'s own end when only since is given while a slider tool has set a range', async () => {
    toolContextMock.store.dispatch(setTimeSliderState(true));
    toolContextMock.store.dispatch(
      updateGlobalDateRangeForSession({ lower: '2026-11-10T00:00:00.000Z', upper: '2026-11-12T00:00:00.000Z' })
    );

    await applyFeedFilter(toolContextMock.context, { since: '2026-11-05T00:00:00.000Z' }, feed);
    toolContextMock.store.dispatch(setTimeSliderState(false));

    expect(getState().data.eventFilter.filter.date_range).toEqual({ lower: '2026-11-05T00:00:00.000Z', upper: null });
  });

  test('says it moved an open time slider to the end of the range it sets', async () => {
    toolContextMock.store.dispatch(setTimeSliderState(true));

    const result = await applyFeedFilter(toolContextMock.context, { since: '2026-11-20T00:00:00.000Z' }, feed);

    expect(result.content[0].text).toBe('Set the Events filter, with the date range it shares with Patrols at '
      + '2026-11-20T00:00:00.000Z to now, moving the open time slider to the range\'s end.');
  });

  test('does not say it moved an open time slider when the range stays as it was', async () => {
    toolContextMock.store.dispatch(setTimeSliderState(true));

    const result = await applyFeedFilter(toolContextMock.context, { since: USER_DATE_RANGE.lower }, feed);

    expect(result.content[0].text).not.toMatch(/time slider/);
  });

  test('refuses a date range that ends before it starts, changing nothing', async () => {
    const result = await applyFeedFilter(toolContextMock.context, { until: '2026-10-01T00:00:00.000Z' }, feed);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getState().data.eventFilter.filter.date_range).toEqual(USER_DATE_RANGE);
    expect(getState().data.eventFilter.filter.text).toBeUndefined();
  });

  test('leaves the date range alone when neither since nor until is given', async () => {
    const result = await applyFeedFilter(toolContextMock.context, {}, feed);

    expect(getState().data.eventFilter.filter.date_range).toEqual(USER_DATE_RANGE);
    expect(result.content[0].text).toBe('Set the Events filter.');
  });
});
