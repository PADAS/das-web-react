import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { fetchEvent } from '../../../ducks/events';
import { FIT_MAX_ZOOM, RECORD_LINK_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { setBounceEventIDs } from '../../../ducks/map-ui';

import openEvent from './';

jest.mock('../../../ducks/events', () => ({
  __esModule: true,
  ...jest.requireActual('../../../ducks/events'),
  fetchEvent: jest.fn(),
}));

const EVENT_ID = 'd45cb504-4612-41fe-9ea5-f1b423ac3ba4';
const EVENT = {
  geojson: { geometry: { coordinates: [36.8, -1.3], type: 'Point' }, type: 'Feature' },
  id: EVENT_ID,
  is_collection: false,
};

describe('AtlasTools - tools - openEvent', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    fetchEvent.mockImplementation(() => async () => ({ data: { data: EVENT } }));
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('loads the event before opening it, then flies to it and bounces its marker', async () => {
    const steps = [];
    fetchEvent.mockImplementation(() => async () => {
      steps.push('fetch');

      return { data: { data: EVENT } };
    });
    const navigate = toolContextMock.environment.navigate;
    toolContextMock.environment.navigate = jest.fn((...args) => {
      steps.push('navigate');
      navigate(...args);
    });

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(steps).toEqual(['fetch', 'navigate']);
    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(toolContextMock.environment.navigate).toHaveBeenCalledWith(`/events/${EVENT_ID}`, undefined, undefined);
    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith([36.8, -1.3], undefined, { isFlight: true });
    expect(toolContextMock.store.getActions()).toEqual([setBounceEventIDs([]), setBounceEventIDs([EVENT_ID])]);
  });

  test('uses the event the store already holds', async () => {
    state.data.eventStore[EVENT_ID] = EVENT;

    await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(fetchEvent).not.toHaveBeenCalled();
  });

  test('refuses, without opening anything, an event that cannot be loaded', async () => {
    fetchEvent.mockImplementation(() => async () => {
      throw Object.assign(new Error('Forbidden'), { response: { status: 403 } });
    });

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Nothing changed: event ${EVENT_ID} could not be loaded (403).`);
    expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
  });

  test('centres the map on the lnglat of a record link instead of the event', async () => {
    await openEvent({ id: EVENT_ID, lnglat: [35, -2] }, toolContextMock.context);

    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith([35, -2], RECORD_LINK_ZOOM, { isFlight: true });
  });

  test('fits the map to the events of an incident collection', async () => {
    fetchEvent.mockImplementation(() => async () => ({
      data: {
        data: {
          contains: [
            { related_event: { geojson: { geometry: { coordinates: [36, -1], type: 'Point' } }, id: 'child-1' } },
            { related_event: { geojson: { geometry: { coordinates: [37, -2], type: 'Point' } }, id: 'child-2' } },
          ],
          id: EVENT_ID,
          is_collection: true,
        },
      },
    }));

    await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(toolContextMock.environment.jumpToLocation)
      .toHaveBeenCalledWith([[36, -1], [37, -2]], undefined, { maxZoom: FIT_MAX_ZOOM });
    expect(toolContextMock.store.getActions()).toContainEqual(setBounceEventIDs(['child-1', 'child-2']));
  });

  test('leaves the map alone while the user is asked about unsaved edits', async () => {
    toolContextMock.environment.isNavigationBlocked = true;

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result.content[0].text).toMatch(/^Asked the user whether to leave the open record/);
    expect(toolContextMock.environment.jumpToLocation).not.toHaveBeenCalled();
  });

  test('fails when the Event Overview does not open', async () => {
    toolContextMock.environment.navigate = jest.fn();

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
    expect(toolContextMock.environment.jumpToLocation).not.toHaveBeenCalled();
  });

  test('refuses on a site without events', async () => {
    state.view.systemConfig.events_enabled = false;

    const result = await openEvent({ id: EVENT_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(fetchEvent).not.toHaveBeenCalled();
  });
});
