import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  readMapView,
  setMapLayersRestoredOnReload,
} from '../../../__test-helpers/atlasTools';
import { FETCH_TRACKS_SUCCESS, TRACK_LENGTH_ORIGINS } from '../../../ducks/tracks';
import { hideSubjects } from '../../../ducks/map-layer-filter';
import { selectTrackSettings } from '../../../selectors/tracks';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import showSubjectTracks from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };

describe('AtlasTools - handlers - showSubjectTracks', () => {
  let state, warn;
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['clearInterval', 'clearTimeout', 'setInterval', 'setTimeout'],
      now: new Date('2026-12-03T00:00:00.000Z'),
    });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMapLayersRestoredOnReload(true);
    state = createAtlasToolsState({
      data: {
        subjectStore: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID }),
          [ATLAS_SUBJECT_ID]: createAtlasSubject(),
        },
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
    window.localStorage.clear();
  });

  const storeTrack = (toolContextMock, id, positions) => toolContextMock.store.dispatch({
    payload: { [id]: createAtlasTrack(positions, FETCHED_DATE_RANGE) },
    type: FETCH_TRACKS_SUCCESS,
  });

  test('pins the tracks and fits the map to them once the last one has loaded', async () => {
    const toolContextMock = createToolContextMock(state);

    const calling = showSubjectTracks({ ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }, toolContextMock.context);
    await new Promise((resolve) => setTimeout(resolve, 100));
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const viewBeforeLastTrack = readMapView(toolContextMock.environment.map);
    storeTrack(toolContextMock, ATLAS_OTHER_SUBJECT_ID, [{ coordinates: [38, -3], time: '2026-12-01T00:00:00.000Z' }]);
    const result = await calling;
    const view = readMapView(toolContextMock.environment.map);

    expect(viewBeforeLastTrack).toEqual({ center: [0, 0], zoom: 10 });
    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text).toMatch(/^Pinned the track of 2 subjects, and moved the map to them\./);
    expect(view.center[0]).toBeCloseTo(37.5);
    expect(view.center[1]).toBeCloseTo(-2.5);
    expect(toolContextMock.store.getState().view.subjectTrackState.pinned)
      .toEqual([ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);
  });

  test('reaches back over the window given for the session only, leaving the user\'s Track Settings', async () => {
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);

    const result = await showSubjectTracks(
      { ids: [ATLAS_SUBJECT_ID], since: '2026-11-26T00:00:00.000Z' },
      toolContextMock.context
    );
    const trackSettings = toolContextMock.store.getState().view.trackSettings;

    expect(selectTrackSettings(toolContextMock.store.getState()))
      .toMatchObject({ length: 7, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
    expect(trackSettings).toMatchObject({ length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
    expect(result.content[0].text)
      .toMatch(/Tracks reach back 7 days, leaving the user's own Track Settings as they were, until the user/);
  });

  test('leaves out gear and static sensors, and says so', async () => {
    state.data.subjectStore[ATLAS_OTHER_SUBJECT_ID] = createAtlasSubject({
      id: ATLAS_OTHER_SUBJECT_ID,
      is_static: true,
    });
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);

    const result = await showSubjectTracks(
      { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] },
      toolContextMock.context
    );

    expect(result.content[0].text).toBe(`Pinned the track of subject ${ATLAS_SUBJECT_ID}, and moved the map to it. `
      + `Left out: subject ${ATLAS_OTHER_SUBJECT_ID} has no track to show.`);
  });

  test('says a subject the user hid shows until the page reloads', async () => {
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(toolContextMock.store.getState().data.mapLayerFilter.hiddenSubjectIDs).not.toContain(ATLAS_SUBJECT_ID);
    expect(result.content[0].text).toBe(`Pinned the track of subject ${ATLAS_SUBJECT_ID}, showing it on the map until `
      + 'the page reloads, and moved the map to it.');
  });

  test('says nothing of reloads for a subject the user hid when map layers are not restored', async () => {
    setMapLayersRestoredOnReload(false);
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Pinned the track of subject ${ATLAS_SUBJECT_ID}, and moved the map to it.`);
  });

  test('says the subjects the user hid show until the page reloads, when all of them were', async () => {
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);
    storeTrack(toolContextMock, ATLAS_OTHER_SUBJECT_ID, [{ coordinates: [38, -3], time: '2026-12-01T00:00:00.000Z' }]);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID));

    const result = await showSubjectTracks(
      { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] },
      toolContextMock.context
    );

    expect(result.content[0].text)
      .toBe('Pinned the track of 2 subjects, showing them on the map until the page reloads, '
        + 'and moved the map to them.');
  });

  test('names the subjects the user hid as shown until the page reloads, when some of them were', async () => {
    const thirdSubjectId = '8b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';
    state.data.subjectStore[ATLAS_OTHER_SUBJECT_ID].name = 'Elephant 2';
    state.data.subjectStore[thirdSubjectId] = createAtlasSubject({ id: thirdSubjectId, name: 'Elephant 3' });
    const toolContextMock = createToolContextMock(state);
    storeTrack(toolContextMock, ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);
    storeTrack(toolContextMock, ATLAS_OTHER_SUBJECT_ID, [{ coordinates: [38, -3], time: '2026-12-01T00:00:00.000Z' }]);
    storeTrack(toolContextMock, thirdSubjectId, [{ coordinates: [38, -2], time: '2026-12-01T00:00:00.000Z' }]);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_OTHER_SUBJECT_ID, thirdSubjectId));

    const result = await showSubjectTracks(
      { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID, thirdSubjectId] },
      toolContextMock.context
    );

    expect(result.content[0].text).toBe('Pinned the track of 3 subjects, showing '
      + `Elephant 2 (subject ${ATLAS_OTHER_SUBJECT_ID}) and Elephant 3 (subject ${thirdSubjectId}) on the map `
      + 'until the page reloads, and moved the map to them.');
  });

  test('refuses when no subject has a track to show', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ subject_subtype: 'ropeless_buoy_gearset' });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result).toEqual(expect.objectContaining({ isError: true }));
    expect(result.content[0].text)
      .toBe(`Nothing changed: subject ${ATLAS_SUBJECT_ID} is fishing gear, shown in the Gear tab.`);
  });

  test('refuses on a site without subjects', async () => {
    state.view.systemConfig.subjects_enabled = false;
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
