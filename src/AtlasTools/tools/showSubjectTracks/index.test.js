import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { FIT_MAX_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { updateTrackState } from '../../../ducks/map-ui';

import showSubjectTracks from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };

describe('AtlasTools - tools - showSubjectTracks', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], now: new Date('2026-12-03T00:00:00Z') });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({
      data: {
        subjectStore: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID }),
          [ATLAS_SUBJECT_ID]: createAtlasSubject(),
        },
      },
    });
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
  });

  const addTrack = (id, positions) => {
    state = { ...state, data: { ...state.data, tracks: { ...state.data.tracks, [id]: createAtlasTrack(positions, FETCHED_DATE_RANGE) } } };
    toolContextMock.setState(state);
  };

  test('pins the tracks and fits the map once every track has loaded', async () => {
    const calling = showSubjectTracks({ ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }, toolContextMock.context);
    await Promise.resolve();
    addTrack(ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);

    expect(toolContextMock.environment.jumpToLocation).not.toHaveBeenCalled();

    addTrack(ATLAS_OTHER_SUBJECT_ID, [{ coordinates: [38, -3], time: '2026-12-01T00:00:00.000Z' }]);
    const result = await calling;

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(toolContextMock.environment.jumpToLocation)
      .toHaveBeenCalledWith([[37, -3], [38, -2]], undefined, { maxZoom: FIT_MAX_ZOOM });
    expect(toolContextMock.store.getActions()).toEqual(expect.arrayContaining([
      showSubjectsFromAtlas(ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID),
      updateTrackState({ pinned: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID], visible: [] }),
    ]));
  });

  test('leaves out gear and static sensors, and says so', async () => {
    state.data.subjectStore[ATLAS_OTHER_SUBJECT_ID] = createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID, is_static: true });
    addTrack(ATLAS_SUBJECT_ID, [{ coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' }]);

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Pinned the track of subject ${ATLAS_SUBJECT_ID} and moved the map to it. `
      + `Left out: subject ${ATLAS_OTHER_SUBJECT_ID} has no track to show.`);
  });

  test('refuses when no subject has a track to show', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ subject_subtype: 'ropeless_buoy_gearset' });

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result).toEqual(expect.objectContaining({ isError: true }));
    expect(result.content[0].text)
      .toBe(`Nothing changed: subject ${ATLAS_SUBJECT_ID} is fishing gear, shown in the Gear tab.`);
  });

  test('refuses on a site without subjects', async () => {
    state.view.systemConfig.subjects_enabled = false;

    const result = await showSubjectTracks({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
