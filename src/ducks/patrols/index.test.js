import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import { mockStore } from '../../__test-helpers/MockStore';
import { PREVIEW_FEATURES } from '../../constants';
import { resetGlobalState } from '../../reducers/global-resettable';

import {
  ADD_PATROL_TO_FEED,
  CREATE_PATROL_REALTIME,
  CREATE_PATROL_SUCCESS,
  createPatrol,
  DELETE_PATROL_BY_ID,
  FETCH_PATROL_TEAM_AND_TRACKING_OPTIONS_SUCCESS,
  FETCH_PATROLS_FEED_NEXT_PAGE_SUCCESS,
  FETCH_PATROLS_FEED_SUCCESS,
  fetchPatrol,
  fetchNextPatrolsFeedPage,
  fetchPatrolLinkTargets,
  fetchPatrolsFeed,
  fetchSubjectLedPatrols,
  fetchPatrolTeamAndTrackingOptions,
  PATROL_CONFIG_API_URL,
  PATROL_LEADERS_API_URL,
  PATROLS_API_URL,
  patrolsFeedReducer,
  patrolStoreReducer,
  patrolTeamAndTrackingOptionsReducer,
  REMOVE_PATROL_FROM_FEED,
  socketCreatePatrol,
  socketDeletePatrol,
  socketUpdatePatrol,
  togglePatrolTrackedSubjectState,
  togglePatrolTrackState,
  UPDATE_PATROL_ERROR,
  UPDATE_PATROL_REALTIME,
  UPDATE_PATROL_STORE,
  UPDATE_PATROL_SUCCESS,
  UPDATE_PATROL_TRACK_STATE,
  updatePatrol,
} from './';

const FEED_EXCLUDED_DETAILS_SEARCH_PARAMS = {
  include_files: 'false',
  include_notes: 'false',
  include_segment_events: 'false',
  include_updates: 'false',
};
const PATROL_A_ID = 'aaaaaaaa-0000-0000-0000-000000000001';
const PATROL_B_ID = 'bbbbbbbb-0000-0000-0000-000000000002';

const SERVED_TEAM_AND_TRACKING = { assets: [], members: [], team: null };

const makePatrol = (id, overrides = {}) => ({
  id,
  priority: 0,
  serial_number: 100,
  state: 'open',
  title: `Patrol ${id}`,
  patrol_segments: [],
  ...overrides,
});

const patrolA = makePatrol(PATROL_A_ID);
const patrolB = makePatrol(PATROL_B_ID);

const server = setupServer();

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  jest.restoreAllMocks();
});
afterAll(() => server.close());

const dispatchAndGetActions = (action) => {
  const store = mockStore({ data: {}, view: {} });
  store.dispatch(action);

  return store.getActions();
};

describe('Ducks - Patrols', () => {
  describe('socketUpdatePatrol', () => {
    test('stores the new patrol data and puts it back in the feed when it matches again', () => {
      expect(dispatchAndGetActions(socketUpdatePatrol({ patrol_data: patrolA, matches_current_filter: true })))
        .toEqual([
          { type: UPDATE_PATROL_REALTIME, payload: patrolA },
          { type: ADD_PATROL_TO_FEED, payload: { isNewPatrol: false, patrolId: PATROL_A_ID } },
        ]);
    });

    test('stores the new patrol data and takes it out of the feed when it stops matching', () => {
      expect(dispatchAndGetActions(socketUpdatePatrol({ patrol_data: patrolA, matches_current_filter: false })))
        .toEqual([
          { type: UPDATE_PATROL_REALTIME, payload: patrolA },
          { type: REMOVE_PATROL_FROM_FEED, payload: PATROL_A_ID },
        ]);
    });
  });

  describe('socketCreatePatrol', () => {
    test('adds the patrol to the feed when it matches the patrol filter', () => {
      expect(dispatchAndGetActions(socketCreatePatrol({ patrol_data: patrolA, matches_current_filter: true })))
        .toEqual([
          { type: CREATE_PATROL_REALTIME, payload: patrolA },
          { type: ADD_PATROL_TO_FEED, payload: { isNewPatrol: true, patrolId: PATROL_A_ID } },
        ]);
    });

    test('stores the patrol but keeps it out of the feed when it does not match', () => {
      expect(dispatchAndGetActions(socketCreatePatrol({ patrol_data: patrolA, matches_current_filter: false })))
        .toEqual([
          { type: CREATE_PATROL_REALTIME, payload: patrolA },
          { type: REMOVE_PATROL_FROM_FEED, payload: PATROL_A_ID },
        ]);
    });
  });

  describe('socketDeletePatrol', () => {
    test('deletes the patrol when it matches the patrol filter', () => {
      expect(dispatchAndGetActions(socketDeletePatrol({ patrol_id: PATROL_A_ID, matches_current_filter: true })))
        .toEqual([{ type: DELETE_PATROL_BY_ID, payload: PATROL_A_ID }]);
    });

    test('deletes the patrol even when it does not match the patrol filter', () => {
      expect(dispatchAndGetActions(socketDeletePatrol({ patrol_id: PATROL_A_ID, matches_current_filter: false })))
        .toEqual([{ type: DELETE_PATROL_BY_ID, payload: PATROL_A_ID }]);
    });
  });

  describe('fetchPatrolLinkTargets', () => {
    test('requests the patrols that may have begun, matching the search text', async () => {
      let searchParams;
      server.use(http.get(PATROLS_API_URL, ({ request }) => {
        searchParams = new URL(request.url).searchParams;

        return HttpResponse.json({ data: { count: 1, next: null, results: [patrolA] } });
      }));

      const page = await mockStore({ data: {}, view: {} }).dispatch(fetchPatrolLinkTargets('boat'));

      expect(page.results).toEqual([patrolA]);
      expect(searchParams.getAll('status')).toEqual(['active', 'done', 'cancelled']);
      expect(searchParams.get('filter')).toBe(JSON.stringify({ text: 'boat' }));
      expect(searchParams.get('exclude_empty_patrols')).toBe('true');
      expect(searchParams.get('include_pauses')).toBe('true');
      expect(searchParams.get('include_segment_events')).toBe('false');
      expect(searchParams.get('page_size')).toBe('25');
    });

    test('does not filter by text when there is no search', async () => {
      let searchParams;
      server.use(http.get(PATROLS_API_URL, ({ request }) => {
        searchParams = new URL(request.url).searchParams;

        return HttpResponse.json({ data: { count: 0, next: null, results: [] } });
      }));

      await mockStore({ data: {}, view: {} }).dispatch(fetchPatrolLinkTargets(''));

      expect(searchParams.has('filter')).toBe(false);
    });

    test('requests the next page by its url', async () => {
      const nextPageUrl = `${PATROLS_API_URL}?page=2`;
      server.use(http.get(PATROLS_API_URL, ({ request }) => HttpResponse.json({
        data: { count: 2, next: null, results: new URL(request.url).searchParams.get('page') === '2' ? [patrolB] : [] },
      })));

      const page = await mockStore({ data: {}, view: {} }).dispatch(fetchPatrolLinkTargets('', { nextPageUrl }));

      expect(page.results).toEqual([patrolB]);
    });

    test('rejects and warns when the request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(PATROLS_API_URL, () => new HttpResponse(null, { status: 500 })));

      await expect(mockStore({ data: {}, view: {} }).dispatch(fetchPatrolLinkTargets(''))).rejects.toThrow();
      expect(console.warn).toHaveBeenCalled();
    });
  });

  describe('fetchSubjectLedPatrols', () => {
    test('requests the patrols the subject led in pages of the largest size, without their details', async () => {
      let searchParams;
      server.use(http.get(PATROLS_API_URL, ({ request }) => {
        searchParams = new URL(request.url).searchParams;

        return HttpResponse.json({ data: { count: 2, next: null, results: [patrolA, patrolB] } });
      }));

      const patrols = await mockStore({ data: {}, view: {} }).dispatch(fetchSubjectLedPatrols('subject-id'));

      expect(patrols).toEqual([patrolA, patrolB]);
      expect(searchParams.get('filter')).toBe(JSON.stringify({ tracked_by: ['subject-id'] }));
      expect(searchParams.get('include_pauses')).toBe('true');
      expect(searchParams.get('page_size')).toBe('4000');
      Object.entries(FEED_EXCLUDED_DETAILS_SEARCH_PARAMS).forEach(([key, value]) => {
        expect(searchParams.get(key)).toBe(value);
      });
    });

    test('follows every page of the patrols the subject led', async () => {
      server.use(http.get(PATROLS_API_URL, ({ request }) => {
        const isSecondPage = new URL(request.url).searchParams.get('page') === '2';

        return HttpResponse.json({
          data: isSecondPage
            ? { count: 2, next: null, results: [patrolB] }
            : { count: 2, next: `${PATROLS_API_URL}?page=2`, results: [patrolA] },
        });
      }));

      const patrols = await mockStore({ data: {}, view: {} }).dispatch(fetchSubjectLedPatrols('subject-id'));

      expect(patrols).toEqual([patrolA, patrolB]);
    });

    test('requests the patrols matching the search text', async () => {
      let searchParams;
      server.use(http.get(PATROLS_API_URL, ({ request }) => {
        searchParams = new URL(request.url).searchParams;

        return HttpResponse.json({ data: { count: 0, next: null, results: [] } });
      }));

      await mockStore({ data: {}, view: {} }).dispatch(fetchSubjectLedPatrols('subject-id', { searchText: 'boat' }));

      expect(searchParams.get('filter')).toBe(JSON.stringify({ tracked_by: ['subject-id'], text: 'boat' }));
    });

    test('rejects and warns when the request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(PATROLS_API_URL, () => new HttpResponse(null, { status: 500 })));

      await expect(mockStore({ data: {}, view: {} }).dispatch(fetchSubjectLedPatrols('subject-id'))).rejects.toThrow();
      expect(console.warn).toHaveBeenCalledWith('Error fetching the patrols a subject led', expect.anything());
    });
  });

  describe('fetchPatrolsFeed', () => {
    const feedResponse = { count: 2, next: null, previous: null, results: [patrolA, patrolB] };

    const respondWithFeed = () => server.use(
      http.get(PATROLS_API_URL, () => HttpResponse.json({ data: feedResponse }))
    );

    test('fills the store before listing the feed, so every listed patrol can be read back', async () => {
      respondWithFeed();

      const store = mockStore({ data: {}, view: {} });
      await store.dispatch(fetchPatrolsFeed()).request;

      expect(store.getActions()).toEqual([
        { type: UPDATE_PATROL_STORE, payload: feedResponse },
        { payload: { count: 2, next: null, results: [PATROL_A_ID, PATROL_B_ID] }, type: FETCH_PATROLS_FEED_SUCCESS },
      ]);
    });

    const fetchFeedSearchParams = async (view = {}) => {
      let requestedUrl = null;
      server.use(http.get(PATROLS_API_URL, ({ request }) => {
        requestedUrl = new URL(request.url);

        return HttpResponse.json({ data: feedResponse });
      }));

      await mockStore({ data: {}, view }).dispatch(fetchPatrolsFeed()).request;

      return requestedUrl.searchParams;
    };

    test('asks for the pauses, so the feed and the socket agree on a patrol\'s legs', async () => {
      expect((await fetchFeedSearchParams()).get('include_pauses')).toBe('true');
    });

    test('asks for whole patrols while patrol schemas are off', async () => {
      const searchParams = Object.fromEntries(await fetchFeedSearchParams());

      Object.keys(FEED_EXCLUDED_DETAILS_SEARCH_PARAMS)
        .forEach((searchParam) => expect(searchParams).not.toHaveProperty(searchParam));
    });

    test('leaves out the history, notes, files and leg events while patrol schemas are on', async () => {
      const searchParams = await fetchFeedSearchParams({
        systemConfig: { previewFeatures: { [PREVIEW_FEATURES.PATROL_SCHEMAS]: true } },
      });

      expect(Object.fromEntries(searchParams)).toMatchObject(FEED_EXCLUDED_DETAILS_SEARCH_PARAMS);
    });

    test('does not report a cancelled request as a failure', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      respondWithFeed();

      const store = mockStore({ data: {}, view: {} });
      const { cancelToken, request } = store.dispatch(fetchPatrolsFeed());

      cancelToken.cancel();
      await request;

      expect(store.getActions()).toEqual([]);
      expect(warn).not.toHaveBeenCalled();
    });

    test('reports a failed request without leaving the feed in a broken state', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(PATROLS_API_URL, () => new HttpResponse(null, { status: 500 })));

      const store = mockStore({ data: {}, view: {} });
      await store.dispatch(fetchPatrolsFeed()).request;

      expect(store.getActions()).toEqual([]);
      expect(warn).toHaveBeenCalled();
    });
  });

  describe('fetchPatrol', () => {
    test('asks for the pauses, so a refetch does not drop the ones the socket sent', async () => {
      let requestedUrl = null;
      server.use(http.get(`${PATROLS_API_URL}:patrolId`, ({ request }) => {
        requestedUrl = new URL(request.url);

        return HttpResponse.json({ data: patrolA });
      }));

      const store = mockStore({ data: {}, view: {} });
      await store.dispatch(fetchPatrol(PATROL_A_ID));

      expect(requestedUrl.searchParams.get('include_pauses')).toBe('true');
      expect(store.getActions()).toEqual([{ payload: patrolA, type: UPDATE_PATROL_SUCCESS }]);
    });

    test('asks for the whole patrol, history, notes, files and leg events included', async () => {
      let requestedUrl = null;
      server.use(http.get(`${PATROLS_API_URL}:patrolId`, ({ request }) => {
        requestedUrl = new URL(request.url);

        return HttpResponse.json({ data: patrolA });
      }));

      await mockStore({ data: {}, view: {} }).dispatch(fetchPatrol(PATROL_A_ID));

      ['include_files', 'include_notes', 'include_segment_events', 'include_updates']
        .forEach((includeParam) => expect(requestedUrl.searchParams.has(includeParam)).toBe(false));
    });
  });

  describe('createPatrol', () => {
    test('asks for the pauses, so the created patrol answers with the legs it has', async () => {
      let requestedUrl = null;
      server.use(http.post(PATROLS_API_URL, ({ request }) => {
        requestedUrl = new URL(request.url);

        return HttpResponse.json({ data: patrolA });
      }));

      const store = mockStore({ data: {}, view: {} });
      await store.dispatch(createPatrol({ title: 'A new patrol' }));

      expect(requestedUrl.searchParams.get('include_pauses')).toBe('true');
      expect(store.getActions()).toEqual([{ payload: patrolA, type: CREATE_PATROL_SUCCESS }]);
    });
  });

  describe('fetchPatrolTeamAndTrackingOptions', () => {
    const assets = [{ id: 'asset-1', name: 'Land Cruiser' }];
    const leaders = [{ id: PATROL_A_ID, name: 'Alex' }, { id: PATROL_B_ID, name: 'Priya' }];
    const members = [{ id: 'member-1', name: 'Ranger Sam' }];
    const teams = [{ display: 'Alpha', id: 'team-1' }];

    const respondWithConfig = (config) => server.use(
      http.get(PATROL_CONFIG_API_URL, () => HttpResponse.json({ data: config }))
    );

    const respondWithLeadersSchema = (properties) => server.use(
      http.get(PATROL_LEADERS_API_URL, () => HttpResponse.json({ data: { properties } }))
    );

    beforeEach(() => {
      respondWithConfig({ assets, members, teams });
      respondWithLeadersSchema({ leader: { enum_ext: leaders.map((value) => ({ value })) } });
    });

    test('unwraps the leaders out of the schema the endpoint answers with', async () => {
      const store = mockStore({ data: {}, view: {} });
      const options = await store.dispatch(fetchPatrolTeamAndTrackingOptions());

      expect(options.leaders).toEqual(leaders);
      expect(store.getActions())
        .toEqual([{ payload: options, type: FETCH_PATROL_TEAM_AND_TRACKING_OPTIONS_SUCCESS }]);
    });

    test('reports no leaders when the schema does not describe any', async () => {
      respondWithLeadersSchema({});

      const store = mockStore({ data: {}, view: {} });

      expect((await store.dispatch(fetchPatrolTeamAndTrackingOptions())).leaders).toEqual([]);
    });

    test('stores the team and tracking lists the config answers with', async () => {
      const store = mockStore({ data: {}, view: {} });
      const options = await store.dispatch(fetchPatrolTeamAndTrackingOptions());

      expect(options.assets).toEqual(assets);
      expect(options.members).toEqual(members);
      expect(options.teams).toEqual(teams);
    });

    test('reports empty lists when the config answers with none of them', async () => {
      respondWithConfig({});

      const store = mockStore({ data: {}, view: {} });
      const options = await store.dispatch(fetchPatrolTeamAndTrackingOptions());

      expect(options).toEqual({ assets: [], hasFetched: true, leaders, members: [], teams: [] });
    });

    test('keeps the leaders and leaves the rosters unfetched when the config request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(PATROL_CONFIG_API_URL, () => new HttpResponse(null, { status: 404 })));

      const store = mockStore({ data: {}, view: {} });
      const options = await store.dispatch(fetchPatrolTeamAndTrackingOptions());

      expect(options).toEqual({ assets: [], hasFetched: false, leaders, members: [], teams: [] });
      expect(store.getActions())
        .toEqual([{ payload: options, type: FETCH_PATROL_TEAM_AND_TRACKING_OPTIONS_SUCCESS }]);
    });

    test('keeps the config lists when the leaders request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(PATROL_LEADERS_API_URL, () => new HttpResponse(null, { status: 500 })));

      const store = mockStore({ data: {}, view: {} });
      const options = await store.dispatch(fetchPatrolTeamAndTrackingOptions());

      expect(options).toEqual({ assets, hasFetched: true, leaders: [], members: members, teams });
    });
  });

  describe('updatePatrol', () => {
    test('stores the patrol the server returns and hands the response back', async () => {
      const updatedPatrol = { ...patrolA, state: 'done' };
      server.use(http.patch(`${PATROLS_API_URL}${PATROL_A_ID}`, () => HttpResponse.json({ data: updatedPatrol })));

      const store = mockStore({ data: {}, view: {} });
      const response = await store.dispatch(updatePatrol({ id: PATROL_A_ID, state: 'done' }));

      expect(store.getActions()).toEqual([{ payload: updatedPatrol, type: UPDATE_PATROL_SUCCESS }]);
      expect(response.data.data).toEqual(updatedPatrol);
    });

    test('asks for the pauses, so the update answers with the legs the patrol has', async () => {
      let requestedUrl = null;
      server.use(http.patch(`${PATROLS_API_URL}${PATROL_A_ID}`, ({ request }) => {
        requestedUrl = new URL(request.url);

        return HttpResponse.json({ data: patrolA });
      }));

      const store = mockStore({ data: {}, view: {} });
      await store.dispatch(updatePatrol({ id: PATROL_A_ID, state: 'done' }));

      expect(requestedUrl.searchParams.get('include_pauses')).toBe('true');
    });

    test('reports the error and rejects when the update fails', async () => {
      server.use(http.patch(`${PATROLS_API_URL}${PATROL_A_ID}`, () => new HttpResponse(null, { status: 500 })));

      const store = mockStore({ data: {}, view: {} });

      await expect(store.dispatch(updatePatrol({ id: PATROL_A_ID }))).rejects.toBeDefined();
      expect(store.getActions()).toEqual([expect.objectContaining({ type: UPDATE_PATROL_ERROR })]);
    });
  });

  describe('togglePatrolTrackState', () => {
    const dispatchToggle = (patrolTrackState) => {
      const store = mockStore({ view: { patrolTrackState } });

      store.dispatch(togglePatrolTrackState(PATROL_A_ID));

      return store.getActions()[0];
    };

    test('shows the track of a patrol that had none shown', () => {
      expect(dispatchToggle({ hiddenSubjects: {}, pinned: [], visible: [] }))
        .toEqual({ payload: { visible: [PATROL_A_ID] }, type: UPDATE_PATROL_TRACK_STATE });
    });

    test('pins the track of a patrol that was showing one', () => {
      expect(dispatchToggle({ hiddenSubjects: {}, pinned: [], visible: [PATROL_A_ID] }))
        .toEqual({ payload: { pinned: [PATROL_A_ID], visible: [] }, type: UPDATE_PATROL_TRACK_STATE });
    });

    test('forgets the subjects the user hid when it hides the track of a patrol that had it pinned', () => {
      expect(dispatchToggle({
        hiddenSubjects: { [PATROL_A_ID]: ['subject123'], [PATROL_B_ID]: ['subject456'] },
        pinned: [PATROL_A_ID],
        visible: [],
      })).toEqual({
        payload: { hiddenSubjects: { [PATROL_B_ID]: ['subject456'] }, pinned: [], visible: [] },
        type: UPDATE_PATROL_TRACK_STATE,
      });
    });
  });

  describe('togglePatrolTrackedSubjectState', () => {
    const dispatchToggle = (hiddenSubjects) => {
      const store = mockStore({ view: { patrolTrackState: { hiddenSubjects, pinned: [], visible: [] } } });

      store.dispatch(togglePatrolTrackedSubjectState(PATROL_A_ID, 'subject123'));

      return store.getActions()[0];
    };

    test('hides a subject the patrol was drawing', () => {
      expect(dispatchToggle({})).toEqual({
        payload: { hiddenSubjects: { [PATROL_A_ID]: ['subject123'] } },
        type: UPDATE_PATROL_TRACK_STATE,
      });
    });

    test('shows a subject the user had hidden', () => {
      expect(dispatchToggle({ [PATROL_A_ID]: ['subject123', 'subject456'] })).toEqual({
        payload: { hiddenSubjects: { [PATROL_A_ID]: ['subject456'] } },
        type: UPDATE_PATROL_TRACK_STATE,
      });
    });

    test('leaves the subjects hidden on other patrols alone', () => {
      expect(dispatchToggle({ [PATROL_B_ID]: ['subject789'] })).toEqual({
        payload: { hiddenSubjects: { [PATROL_A_ID]: ['subject123'], [PATROL_B_ID]: ['subject789'] } },
        type: UPDATE_PATROL_TRACK_STATE,
      });
    });
  });

  describe('patrolStoreReducer', () => {
    const loadedStore = { [PATROL_A_ID]: patrolA, [PATROL_B_ID]: patrolB };

    test('merges a realtime update into the stored patrol', () => {
      const state = patrolStoreReducer(loadedStore, {
        type: UPDATE_PATROL_REALTIME,
        payload: { id: PATROL_A_ID, state: 'done' },
      });

      expect(state[PATROL_A_ID]).toEqual({ ...patrolA, state: 'done' });
      expect(state[PATROL_B_ID]).toBe(patrolB);
    });

    test('keeps the pause legs a realtime update carries, so a paused patrol stays paused', () => {
      const runningLeg = { id: 'leg-1', is_pause: false, time_range: { start_time: '2026-04-13T06:00:00.000Z' } };
      const pauseLeg = { id: 'pause-1', is_pause: true, time_range: { start_time: '2026-04-13T10:00:00.000Z' } };

      const state = patrolStoreReducer({ [PATROL_A_ID]: makePatrol(PATROL_A_ID) }, {
        payload: makePatrol(PATROL_A_ID, { patrol_segments: [runningLeg, pauseLeg] }),
        type: UPDATE_PATROL_REALTIME,
      });

      expect(state[PATROL_A_ID].patrol_segments).toEqual([runningLeg, pauseLeg]);
    });

    test('merges each patrol of a fetched feed page in, leaving the patrols it left out alone', () => {
      const state = patrolStoreReducer(loadedStore, {
        type: UPDATE_PATROL_STORE,
        payload: { results: [{ ...patrolA, title: 'Renamed' }] },
      });

      expect(state[PATROL_A_ID]).toEqual({ ...patrolA, title: 'Renamed' });
      expect(state[PATROL_B_ID]).toBe(patrolB);
    });

    test('replaces the collections of a stored patrol instead of merging them item by item', () => {
      const storedPatrol = makePatrol(PATROL_A_ID, {
        patrol_segments: [
          { id: 'leg-1', ...SERVED_TEAM_AND_TRACKING },
          { id: 'leg-2', ...SERVED_TEAM_AND_TRACKING },
        ],
      });

      const state = patrolStoreReducer({ [PATROL_A_ID]: storedPatrol }, {
        type: UPDATE_PATROL_STORE,
        payload: {
          results: [makePatrol(PATROL_A_ID, { patrol_segments: [{ id: 'leg-1', ...SERVED_TEAM_AND_TRACKING }] })],
        },
      });

      expect(state[PATROL_A_ID].patrol_segments).toEqual([{ id: 'leg-1', ...SERVED_TEAM_AND_TRACKING }]);
    });

    test('stores a patrol created through the API', () => {
      const state = patrolStoreReducer({}, { payload: patrolA, type: CREATE_PATROL_SUCCESS });

      expect(state[PATROL_A_ID]).toEqual(patrolA);
    });

    test('keeps the patrol data when it only leaves the feed, so open views can still show it', () => {
      const state = patrolStoreReducer(loadedStore, {
        type: REMOVE_PATROL_FROM_FEED,
        payload: PATROL_A_ID,
      });

      expect(state[PATROL_A_ID]).toBe(patrolA);
    });

    test('drops the patrol data when the patrol is deleted', () => {
      const state = patrolStoreReducer(loadedStore, {
        type: DELETE_PATROL_BY_ID,
        payload: PATROL_A_ID,
      });

      expect(state).not.toHaveProperty(PATROL_A_ID);
      expect(state[PATROL_B_ID]).toBe(patrolB);
    });

    test('empties the store on a global reset', () => {
      expect(patrolStoreReducer(loadedStore, resetGlobalState())).toEqual({});
    });

    describe('ordering the legs of a patrol', () => {
      const leg = (id, startTime, overrides) => ({
        id,
        time_range: { end_time: null, start_time: startTime },
        ...SERVED_TEAM_AND_TRACKING,
        ...overrides,
      });

      const storeLegs = (patrolSegments) => patrolStoreReducer({}, {
        payload: { results: [makePatrol(PATROL_A_ID, { patrol_segments: patrolSegments })] },
        type: UPDATE_PATROL_STORE,
      })[PATROL_A_ID].patrol_segments.map(({ id }) => id);

      test('sorts them by the time they start', () => {
        expect(storeLegs([
          leg('leg-2', '2026-04-13T10:00:00.000Z'),
          leg('leg-1', '2026-04-13T06:00:00.000Z'),
        ])).toEqual(['leg-1', 'leg-2']);
      });

      test('reads the scheduled start of a leg that has not started', () => {
        expect(storeLegs([
          leg('leg-2', null, { scheduled_start: '2026-04-13T10:00:00.000Z' }),
          leg('leg-1', '2026-04-13T06:00:00.000Z'),
        ])).toEqual(['leg-1', 'leg-2']);
      });

      test('leaves the legs that carry no start of their own at the end', () => {
        expect(storeLegs([
          leg('leg-3', null),
          leg('leg-2', '2026-04-13T10:00:00.000Z'),
          leg('leg-1', '2026-04-13T06:00:00.000Z'),
        ])).toEqual(['leg-1', 'leg-2', 'leg-3']);
      });

      test('keeps the order legs that start at the same time came in', () => {
        expect(storeLegs([
          leg('leg-1', '2026-04-13T06:00:00.000Z'),
          leg('leg-2', '2026-04-13T06:00:00.000Z'),
        ])).toEqual(['leg-1', 'leg-2']);
      });

      test('hands back the very array a patrol whose legs are in order came with', () => {
        const patrolSegments = [
          leg('leg-1', '2026-04-13T06:00:00.000Z'),
          leg('leg-2', '2026-04-13T10:00:00.000Z'),
        ];

        const state = patrolStoreReducer({}, {
          payload: { results: [makePatrol(PATROL_A_ID, { patrol_segments: patrolSegments })] },
          type: UPDATE_PATROL_STORE,
        });

        expect(state[PATROL_A_ID].patrol_segments).toBe(patrolSegments);
      });

      test('sorts the legs a realtime update brings in too', () => {
        const state = patrolStoreReducer({}, {
          payload: makePatrol(PATROL_A_ID, {
            patrol_segments: [
              leg('leg-2', '2026-04-13T10:00:00.000Z'),
              leg('leg-1', '2026-04-13T06:00:00.000Z'),
            ],
          }),
          type: UPDATE_PATROL_REALTIME,
        });

        expect(state[PATROL_A_ID].patrol_segments.map(({ id }) => id)).toEqual(['leg-1', 'leg-2']);
      });
    });
  });

  describe('fetchNextPatrolsFeedPage', () => {
    test('fills the store before appending the page to the feed', async () => {
      const nextPageUrl = `${PATROLS_API_URL}?page=2`;
      const pageResponse = { count: 3, next: null, previous: PATROLS_API_URL, results: [patrolB] };
      server.use(http.get(PATROLS_API_URL, () => HttpResponse.json({ data: pageResponse })));

      const store = mockStore({ data: {}, view: {} });
      await store.dispatch(fetchNextPatrolsFeedPage(nextPageUrl));

      expect(store.getActions()).toEqual([
        { type: UPDATE_PATROL_STORE, payload: pageResponse },
        { payload: { count: 3, next: null, results: [PATROL_B_ID] }, type: FETCH_PATROLS_FEED_NEXT_PAGE_SUCCESS },
      ]);
    });

    test('drops a page still loading when the feed is fetched again for a new filter', async () => {
      const nextPageUrl = `${PATROLS_API_URL}?page=2`;
      server.use(http.get(PATROLS_API_URL, async ({ request }) => {
        if (new URL(request.url).searchParams.get('page') === '2') {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }

        return HttpResponse.json({ data: { count: 1, next: null, previous: null, results: [patrolB] } });
      }));

      const store = mockStore({ data: {}, view: {} });
      const pendingPage = store.dispatch(fetchNextPatrolsFeedPage(nextPageUrl)).then(() => 'loaded', () => 'dropped');
      await store.dispatch(fetchPatrolsFeed()).request;

      expect(await pendingPage).toBe('dropped');
      expect(store.getActions().map((action) => action.type)).not.toContain(FETCH_PATROLS_FEED_NEXT_PAGE_SUCCESS);
    });
  });

  describe('patrolsFeedReducer', () => {
    const loadedFeed = { count: 2, next: null, results: [PATROL_A_ID, PATROL_B_ID] };

    test('appends the next page and takes its count and next link', () => {
      const firstPage = { count: 3, next: 'page-2', results: [PATROL_A_ID] };

      expect(patrolsFeedReducer(firstPage, {
        payload: { count: 3, next: null, results: [PATROL_B_ID] },
        type: FETCH_PATROLS_FEED_NEXT_PAGE_SUCCESS,
      })).toEqual({ count: 3, next: null, results: [PATROL_A_ID, PATROL_B_ID] });
    });

    test('lists a patrol once when a page repeats one already in the feed', () => {
      const firstPage = { count: 3, next: 'page-2', results: [PATROL_A_ID] };

      expect(patrolsFeedReducer(firstPage, {
        payload: { count: 3, next: null, results: [PATROL_A_ID, PATROL_B_ID] },
        type: FETCH_PATROLS_FEED_NEXT_PAGE_SUCCESS,
      }).results).toEqual([PATROL_A_ID, PATROL_B_ID]);
    });

    test('takes the patrol out of the feed when it stops matching the filter', () => {
      expect(patrolsFeedReducer(loadedFeed, { type: REMOVE_PATROL_FROM_FEED, payload: PATROL_A_ID }))
        .toEqual({ count: 1, next: null, results: [PATROL_B_ID] });
    });

    test('takes the patrol out of the feed when it is deleted', () => {
      expect(patrolsFeedReducer(loadedFeed, { type: DELETE_PATROL_BY_ID, payload: PATROL_A_ID }))
        .toEqual({ count: 1, next: null, results: [PATROL_B_ID] });
    });

    test('adds a patrol that matches the filter to the top of the feed, only once', () => {
      const addPatrolA = { type: ADD_PATROL_TO_FEED, payload: { isNewPatrol: true, patrolId: PATROL_A_ID } };
      const state = patrolsFeedReducer({ count: 1, next: null, results: [PATROL_B_ID] }, addPatrolA);

      expect(state).toEqual(loadedFeed);
      expect(patrolsFeedReducer(state, addPatrolA)).toBe(state);
    });

    test('counts an updated patrol that starts matching once every page is loaded', () => {
      const state = patrolsFeedReducer(
        { count: 1, next: null, results: [PATROL_B_ID] },
        { type: ADD_PATROL_TO_FEED, payload: { isNewPatrol: false, patrolId: PATROL_A_ID } }
      );

      expect(state.count).toBe(2);
    });

    test('does not count an updated patrol again while pages are left, as it may be on one', () => {
      const state = patrolsFeedReducer(
        { count: 500, next: 'page-2', results: [PATROL_B_ID] },
        { type: ADD_PATROL_TO_FEED, payload: { isNewPatrol: false, patrolId: PATROL_A_ID } }
      );

      expect(state).toEqual({ count: 500, next: 'page-2', results: [PATROL_A_ID, PATROL_B_ID] });
    });

    test('counts a new patrol while pages are left', () => {
      const state = patrolsFeedReducer(
        { count: 500, next: 'page-2', results: [PATROL_B_ID] },
        { type: ADD_PATROL_TO_FEED, payload: { isNewPatrol: true, patrolId: PATROL_A_ID } }
      );

      expect(state.count).toBe(501);
    });

    test('holds on to the feed it has when a patrol it never listed leaves or is deleted', () => {
      expect(patrolsFeedReducer(loadedFeed, { type: REMOVE_PATROL_FROM_FEED, payload: 'unlisted' }))
        .toBe(loadedFeed);
      expect(patrolsFeedReducer(loadedFeed, { type: DELETE_PATROL_BY_ID, payload: 'unlisted' }))
        .toBe(loadedFeed);
    });

    test('empties the feed on a global reset', () => {
      expect(patrolsFeedReducer(loadedFeed, resetGlobalState())).toEqual({ count: null, next: null, results: [] });
    });
  });


  describe('patrolTeamAndTrackingOptionsReducer', () => {
    const loadedOptions = {
      assets: [{ id: 'asset-1', name: 'Radio 7' }],
      leaders: [{ id: 'leader-1', name: 'Alex' }],
      members: [{ id: 'member-1', name: 'Maya Chen' }],
      teams: [{ id: 'team-1', name: 'Alpha' }],
    };

    test('replaces the options it has with the ones the site serves', () => {
      const newOptions = { assets: [], leaders: [{ id: 'leader-2', name: 'Priya' }], members: [], teams: [] };

      expect(patrolTeamAndTrackingOptionsReducer(
        loadedOptions,
        { payload: newOptions, type: FETCH_PATROL_TEAM_AND_TRACKING_OPTIONS_SUCCESS }
      )).toEqual(newOptions);
    });

    test('empties the options on a global reset', () => {
      expect(patrolTeamAndTrackingOptionsReducer(loadedOptions, resetGlobalState()))
        .toEqual({ assets: [], hasFetched: false, leaders: [], members: [], teams: [] });
    });
  });
});
