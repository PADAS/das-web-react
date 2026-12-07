import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import { FETCH_TRACKS_SUCCESS } from '../../../ducks/tracks';
import { PATROLS_API_URL } from '../../../ducks/patrols';
import { RECORD_LINK_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { scheduledPatrol } from '../../../__test-helpers/fixtures/patrols';

import openPatrol from './';

const PATROL_ID = '05113dd3-3f41-49ef-aa7d-fbc6b7379533';
const START_POINT = [-103.40970236937243, 20.73511376906127];
const FETCHED_DATE_RANGE = { since: '2026-10-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };

const createLeader = (id, name) => ({ content_type: 'observations.subject', id, name, subject_type: 'person' });

const ACTIVE_PATROL = {
  files: [],
  id: PATROL_ID,
  notes: [],
  patrol_segments: [
    {
      events: [],
      id: 'leg-1',
      leader: createLeader(ATLAS_SUBJECT_ID, 'Alex'),
      time_range: { end_time: '2026-12-02T10:00:00.000Z', start_time: '2026-12-02T08:00:00.000Z' },
    },
    {
      events: [],
      id: 'leg-2',
      leader: createLeader(ATLAS_OTHER_SUBJECT_ID, 'Sam'),
      time_range: { end_time: null, start_time: '2026-12-02T10:00:00.000Z' },
    },
  ],
  priority: 0,
  serial_number: 1595,
  state: 'open',
  title: 'North patrol',
  updates: [],
};

let patrolResponse;
const server = setupServer(
  http.get(`${PATROLS_API_URL}:id`, () => patrolResponse())
);

describe('AtlasTools - handlers - openPatrol', () => {
  let state, warn;
  beforeAll(() => server.listen());

  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: [
        'clearImmediate',
        'clearInterval',
        'clearTimeout',
        'nextTick',
        'queueMicrotask',
        'setImmediate',
        'setInterval',
        'setTimeout',
      ],
      now: new Date('2026-12-03T00:00:00.000Z'),
    });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    patrolResponse = () => HttpResponse.json({ data: scheduledPatrol });
    state = createAtlasToolsState();
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
    server.resetHandlers();
  });

  afterAll(() => server.close());

  const storeTrack = (toolContextMock, subjectId, position) => toolContextMock.store.dispatch({
    payload: { [subjectId]: createAtlasTrack([position], FETCHED_DATE_RANGE) },
    type: FETCH_TRACKS_SUCCESS,
  });

  test('loads the patrol, opens it without fetching it again, pins its track and fits the map to it', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Opened patrol ${scheduledPatrol.id}, pinned its track, `
      + 'which shows once it begins, and fitted the map to it.');
    expect(toolContextMock.environment.location.pathname).toBe(`/patrols/${scheduledPatrol.id}`);
    expect(toolContextMock.environment.navigationData).toEqual({ fetchedPatrolId: scheduledPatrol.id });
    expect(toolContextMock.store.getState().view.patrolTrackState.pinned).toEqual([scheduledPatrol.id]);
    expect(readMapView(toolContextMock.environment.map).center[0]).toBeCloseTo(START_POINT[0]);
    expect(readMapView(toolContextMock.environment.map).center[1]).toBeCloseTo(START_POINT[1]);
  });

  test('opens the patrol and pins its track without moving a map that is not available', async () => {
    const toolContextMock = createToolContextMock(state, { environment: { map: null } });

    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text).toBe(`Opened patrol ${scheduledPatrol.id} and pinned its track, `
      + 'which shows once it begins; the map is not available, so it did not move.');
    expect(toolContextMock.environment.location.pathname).toBe(`/patrols/${scheduledPatrol.id}`);
    expect(toolContextMock.store.getState().view.patrolTrackState.pinned).toEqual([scheduledPatrol.id]);
  });

  test('fits the map only once every subject the patrol tracked has its track', async () => {
    patrolResponse = () => HttpResponse.json({ data: ACTIVE_PATROL });
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, { coordinates: [36, -1], time: '2026-12-02T09:00:00.000Z' });

    const resultPromise = openPatrol({ id: PATROL_ID }, toolContextMock.context);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const viewBeforeLateTrack = readMapView(toolContextMock.environment.map);
    storeTrack(toolContextMock, ATLAS_OTHER_SUBJECT_ID, { coordinates: [38, -3], time: '2026-12-02T11:00:00.000Z' });
    const result = await resultPromise;

    expect(viewBeforeLateTrack).toEqual({ center: [0, 0], zoom: 10 });
    expect(result.content[0].text).toBe(`Opened patrol ${PATROL_ID}, pinned its track, and fitted the map to it.`);
    expect(readMapView(toolContextMock.environment.map).center[0]).toBeCloseTo(37);
    expect(readMapView(toolContextMock.environment.map).center[1]).toBeCloseTo(-2);
  });

  test('centres the map on the lnglat of a record link instead of fitting it', async () => {
    const toolContextMock = createToolContextMock(state);

    await openPatrol({ id: scheduledPatrol.id, lnglat: [35, -2] }, toolContextMock.context);

    expect(readMapView(toolContextMock.environment.map)).toEqual({ center: [35, -2], zoom: RECORD_LINK_ZOOM });
  });

  test('leaves the time slider open, and says the map does not draw a track that began after it', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    patrolResponse = () => HttpResponse.json({ data: ACTIVE_PATROL });
    const toolContextMock = createToolContextMock(state);

    const result = await openPatrol({ id: PATROL_ID, lnglat: [35, -2] }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(true);
    expect(result.content[0].text).toBe(`Opened patrol ${PATROL_ID}, pinned its track, and moved the map to 35, -2. `
      + 'The time slider is open at 2026-11-10T00:00:00.000Z, so the map does not draw its track, '
      + 'which began after it.');
  });

  test('refuses, without opening anything, a patrol that cannot be loaded', async () => {
    patrolResponse = () => new HttpResponse(null, { status: 404 });
    const toolContextMock = createToolContextMock(state);

    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Nothing changed: patrol ${scheduledPatrol.id} could not be loaded (404).`);
    expect(toolContextMock.environment.location.pathname).toBe('/');
  });

  test('refuses a user who may not read patrols', async () => {
    const toolContextMock = createToolContextMock(state, { environment: { canReadPatrols: false } });

    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(toolContextMock.store.getState().data.patrolStore[scheduledPatrol.id]).toBeUndefined();
  });

  test('neither pins nor moves anything while the user is asked about unsaved edits', async () => {
    const toolContextMock = createToolContextMock(state, { environment: { isNavigationBlocked: true } });
    const viewBefore = readMapView(toolContextMock.environment.map);

    await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.patrolTrackState.pinned).toEqual([]);
    expect(readMapView(toolContextMock.environment.map)).toEqual(viewBefore);
  });
});
