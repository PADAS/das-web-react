import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { EVENT_SORT_OPTIONS } from '../../../constants';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { UPDATE_EVENT_FILTER } from '../../../ducks/event-filter';

import filterEvents from './';

const EVENT_TYPE_ID = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

describe('AtlasTools - tools - filterEvents', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getFilterUpdate = () => toolContextMock.store.getActions()
    .find((action) => action.type === UPDATE_EVENT_FILTER)?.payload;

  test('sets the filter and opens the Events feed', async () => {
    const result = await filterEvents({
      event_types: [EVENT_TYPE_ID],
      priority: [300],
      since: '2026-11-20T00:00:00.000Z',
      sort: { dir: 'up', field: 'event_time' },
      state: 'active',
      text: 'snare',
    }, toolContextMock.context);

    expect(getFilterUpdate()).toEqual({
      filter: {
        date_range: { lower: '2026-11-20T00:00:00.000Z', upper: null },
        event_type: [EVENT_TYPE_ID],
        priority: [300],
        sort: ['up', EVENT_SORT_OPTIONS.find((option) => option.value === 'event_time')],
        text: 'snare',
      },
      state: ['active', 'new'],
    });
    expect(result.content[0].text).toBe('Set the Events filter and opened the Events feed.');
    expect(toolContextMock.environment.navigate).toHaveBeenCalledWith('/events', undefined, undefined);
  });

  test('sets the filter without opening the feed when asked not to', async () => {
    const result = await filterEvents({ open: false, text: 'snare' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Set the Events filter.');
    expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
  });

  test('refuses a since after the end the filter keeps', async () => {
    state.data.eventFilter.filter.date_range = { lower: '2026-11-01T00:00:00.000Z', upper: '2026-11-10T00:00:00.000Z' };

    const result = await filterEvents({ since: '2026-11-20T00:00:00.000Z' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getFilterUpdate()).toBeUndefined();
  });

  test('leaves an open record with unsaved edits, and says so', async () => {
    toolContextMock.environment.isNavigationBlocked = true;

    const result = await filterEvents({ text: 'snare' }, toolContextMock.context);

    expect(result.content[0].text).toBe(
      'Set the Events filter, but did not open the Events feed, as the open record has unsaved edits.'
    );
  });

  test('fails when the Events feed does not open', async () => {
    toolContextMock.environment.navigate = jest.fn();

    const result = await filterEvents({ text: 'snare' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
  });

  test('refuses on a site without events', async () => {
    state.view.systemConfig.events_enabled = false;

    const result = await filterEvents({ text: 'snare' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getFilterUpdate()).toBeUndefined();
  });
});
