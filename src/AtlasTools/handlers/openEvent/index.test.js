import {
  createAtlasToolsState,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import { fetchEvent } from '../../../ducks/events';
import { RECORD_LINK_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import openEvent from './';

jest.mock('../../../ducks/events', () => ({
  __esModule: true,
  ...jest.requireActual('../../../ducks/events'),
  fetchEvent: jest.fn(),
}));

const EVENT_ID = 'd45cb504-4612-41fe-9ea5-f1b423ac3ba4';

describe('AtlasTools - handlers - openEvent', () => {
  let event, state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    event = {
      event_details: {},
      files: [],
      geojson: { geometry: { coordinates: [36.8, -1.3], type: 'Point' }, type: 'Feature' },
      id: EVENT_ID,
      is_collection: false,
      notes: [],
      updates: [],
    };
    fetchEvent.mockImplementation(() => async () => ({ data: { data: event } }));
    state = createAtlasToolsState();
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getMapView = (toolContextMock) => readMapView(toolContextMock.environment.map);

  test('opens the event, moves the map to it and bounces its marker', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Opened event ${EVENT_ID} and moved the map to it.`);
    expect(toolContextMock.environment.location.pathname).toBe(`/events/${EVENT_ID}`);
    expect(getMapView(toolContextMock).center).toEqual([36.8, -1.3]);
    expect(toolContextMock.store.getState().view.bounceEventIDs).toEqual([EVENT_ID]);
  });

  test('opens the event without moving a map that is not available', async () => {
    const toolContextMock = createToolContextMock(state, { environment: { map: null } });

    const result = await openEvent({ id: EVENT_ID, lnglat: [37, -2] }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text).toBe(`Opened event ${EVENT_ID}; the map is not available, so it did not move.`);
    expect(toolContextMock.environment.location.pathname).toBe(`/events/${EVENT_ID}`);
  });

  test('leaves the camera from before it on the entry Back returns to', async () => {
    const toolContextMock = createToolContextMock(state);
    const viewBefore = getMapView(toolContextMock);

    await openEvent({ id: EVENT_ID }, toolContextMock.context);
    const history = toolContextMock.environment.history;

    expect(history.entries.map((entry) => entry.pathname)).toEqual(['/', `/events/${EVENT_ID}`]);
    expect(history.entries[0].state.atlasCamera).toEqual({ ...viewBefore, bearing: 0, pitch: 0 });
    expect(history.entries[1].state.atlasCamera.center[0]).toBeCloseTo(36.8);
  });

  test('loads the event before opening it', async () => {
    const toolContextMock = createToolContextMock(state);
    let pathnameWhenFetched;
    fetchEvent.mockImplementation(() => async () => {
      pathnameWhenFetched = toolContextMock.environment.location.pathname;

      return { data: { data: event } };
    });

    await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(pathnameWhenFetched).toBe('/');
  });

  test('uses an event the store already holds in full', async () => {
    state.data.eventStore[EVENT_ID] = event;
    const toolContextMock = createToolContextMock(state);

    await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(fetchEvent).not.toHaveBeenCalled();
  });

  test('fetches an event the store holds only from a feed', async () => {
    state.data.eventStore[EVENT_ID] = { geojson: event.geojson, id: EVENT_ID };
    const toolContextMock = createToolContextMock(state);

    await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(fetchEvent).toHaveBeenCalledWith(EVENT_ID);
  });

  test('refuses, without opening anything, an event that cannot be loaded', async () => {
    fetchEvent.mockImplementation(() => async () => {
      throw Object.assign(new Error('Forbidden'), { response: { status: 403 } });
    });
    const toolContextMock = createToolContextMock(state);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Nothing changed: event ${EVENT_ID} could not be loaded (403).`);
    expect(toolContextMock.environment.location.pathname).toBe('/');
  });

  test('centres the map on the lnglat of a record link instead of the event', async () => {
    const toolContextMock = createToolContextMock(state);

    await openEvent({ id: EVENT_ID, lnglat: [35, -2] }, toolContextMock.context);

    expect(getMapView(toolContextMock)).toEqual({ center: [35, -2], zoom: RECORD_LINK_ZOOM });
  });

  test('fits the map to the events of an incident collection, and bounces them', async () => {
    event = {
      ...event,
      contains: [
        { related_event: { geojson: { geometry: { coordinates: [36, -1], type: 'Point' } }, id: 'child-1' } },
        { related_event: { geojson: { geometry: { coordinates: [37, -2], type: 'Point' } }, id: 'child-2' } },
      ],
      geojson: null,
      is_collection: true,
    };
    const toolContextMock = createToolContextMock(state);

    await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(getMapView(toolContextMock).center[0]).toBeCloseTo(36.5);
    expect(getMapView(toolContextMock).center[1]).toBeCloseTo(-1.5);
    expect(toolContextMock.store.getState().view.bounceEventIDs).toEqual(['child-1', 'child-2']);
  });

  test('leaves the time slider open, and says the map hides an event reported after it', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    event.time = '2026-11-20T00:00:00.000Z';
    const toolContextMock = createToolContextMock(state);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(true);
    expect(result.content[0].text).toBe(`Opened event ${EVENT_ID} and moved the map to it. The time slider is open at `
      + '2026-11-10T00:00:00.000Z, so the map hides the event, reported after it.');
  });

  test('says nothing of a time slider open after the event was reported', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    event.time = '2026-11-01T00:00:00.000Z';
    const toolContextMock = createToolContextMock(state);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Opened event ${EVENT_ID} and moved the map to it.`);
  });

  test('leaves the map and the time slider alone while the user is asked about unsaved edits', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state, { environment: { isNavigationBlocked: true } });
    const viewBefore = getMapView(toolContextMock);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result.content[0].text).toMatch(/^Asked the user whether to leave the open record/);
    expect(getMapView(toolContextMock)).toEqual(viewBefore);
    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(true);
  });

  test('fails, leaving the map alone, when the Event Overview does not open', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.environment.navigate = jest.fn(() => toolContextMock.environment.routerNavigate('/settings'));
    const viewBefore = getMapView(toolContextMock);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
    expect(getMapView(toolContextMock)).toEqual(viewBefore);
  });

  test('refuses on a site without events', async () => {
    state.view.systemConfig.events_enabled = false;
    const toolContextMock = createToolContextMock(state);

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(fetchEvent).not.toHaveBeenCalled();
  });
});
