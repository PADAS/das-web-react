import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { EVENT_SORT_OPTIONS } from '../../../constants';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import filterEvents from './';

const EVENT_TYPE_ID = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

describe('AtlasTools - handlers - filterEvents', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getEventFilter = () => toolContextMock.store.getState().data.eventFilter;

  test('sets the filter without opening the Events feed', async () => {
    const result = await filterEvents({
      event_types: [EVENT_TYPE_ID],
      priority: [300],
      sort: { dir: 'up', field: 'event_time' },
      state: 'active',
      text: 'snare',
    }, toolContextMock.context);

    expect(getEventFilter().filter).toEqual(expect.objectContaining({
      date_range: { lower: '2026-11-01T00:00:00.000Z', upper: null },
      event_type: [EVENT_TYPE_ID],
      priority: [300],
      sort: ['up', EVENT_SORT_OPTIONS.find((option) => option.value === 'event_time')],
      text: 'snare',
    }));
    expect(getEventFilter().state).toEqual(['active', 'new']);
    expect(result.content[0].text).toBe('Set the Events filter.');
    expect(toolContextMock.environment.history.entries).toHaveLength(1);
  });

  test('opens the Events feed when asked to', async () => {
    const result = await filterEvents({ open: true, text: 'snare' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Set the Events filter, and opened the Events feed.');
    expect(toolContextMock.environment.location.pathname).toBe('/events');
  });

  test('leaves an open record with unsaved edits, and says so', async () => {
    toolContextMock.environment.isNavigationBlocked = true;

    const result = await filterEvents({ open: true, text: 'snare' }, toolContextMock.context);

    expect(result.content[0].text).toBe(
      'Set the Events filter, but did not open the Events feed, as the open record has unsaved edits.'
    );
    expect(getEventFilter().filter.text).toBe('snare');
  });

  test('fails when the Events feed does not open', async () => {
    toolContextMock.environment.navigate = jest.fn(() => toolContextMock.environment.routerNavigate('/settings'));

    const result = await filterEvents({ open: true, text: 'snare' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
  });

  test('refuses on a site without events', async () => {
    state.view.systemConfig.events_enabled = false;

    const result = await filterEvents({ text: 'snare' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getEventFilter().filter.text).toBeUndefined();
  });
});
