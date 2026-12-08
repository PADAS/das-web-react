import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import { MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';
import { STATUS_META_KEY, SUBJECT_ZOOM, TOOL_STATUSES } from '../constants';

import showSubjectTrackData from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };

describe('AtlasTools - utils - showSubjectTrackData', () => {
  let layer, state, warn;
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['clearInterval', 'clearTimeout', 'setInterval', 'setTimeout'],
      now: new Date('2026-12-03T00:00:00.000Z'),
    });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    layer = {
      describe: (ids) => `Drew ${ids.join(' and ')}`,
      shouldFrameSingleSubject: false,
      show: jest.fn(),
    };
    state = createAtlasToolsState({
      data: {
        subjectStore: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID }),
          [ATLAS_SUBJECT_ID]: createAtlasSubject(),
        },
        tracks: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasTrack(
            [{ coordinates: [38, -3], time: '2026-12-01T00:00:00.000Z' }],
            FETCHED_DATE_RANGE
          ),
          [ATLAS_SUBJECT_ID]: createAtlasTrack(
            [{ coordinates: [36, -1], time: '2026-12-02T00:00:00.000Z' }],
            FETCHED_DATE_RANGE
          ),
        },
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
  });

  test('shows the layer for the subjects it can, and moves the map to all of them', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectTrackData(
      toolContextMock.context,
      { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] },
      layer
    );
    const view = readMapView(toolContextMock.environment.map);

    expect(layer.show).toHaveBeenCalledWith(toolContextMock.context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);
    expect(result.content[0].text)
      .toBe(`Drew ${ATLAS_SUBJECT_ID} and ${ATLAS_OTHER_SUBJECT_ID}, and moved the map to them.`);
    expect(view.center[0]).toBeCloseTo(37);
    expect(view.center[1]).toBeCloseTo(-2);
  });

  test('says so when no track has a position within the track length', async () => {
    state.data.tracks = {};
    state.data.tracks[ATLAS_SUBJECT_ID] = createAtlasTrack([], FETCHED_DATE_RANGE);
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectTrackData(toolContextMock.context, { ids: [ATLAS_SUBJECT_ID] }, layer);

    expect(result.content[0].text)
      .toBe(`Drew ${ATLAS_SUBJECT_ID}; it has no positions within the track length to move the map to.`);
  });

  test('says the open time slider leaves out positions after it, when no window is given', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-12-02T12:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectTrackData(toolContextMock.context, { ids: [ATLAS_SUBJECT_ID] }, layer);

    expect(result.content[0].text).toBe(`Drew ${ATLAS_SUBJECT_ID}, and moved the map to it. The time slider is open `
      + 'at 2026-12-02T12:00:00.000Z, so the map leaves out positions after it.');
  });

  test('fails, saying the tracks did not load, when none of their fetches succeeds in time', async () => {
    state.data.tracks = {};
    const toolContextMock = createToolContextMock(state);
    jest.spyOn(toolContextMock.context, 'waitForTracks').mockResolvedValue(false);

    const result = await showSubjectTrackData(toolContextMock.context, { ids: [ATLAS_SUBJECT_ID] }, layer);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
    expect(result.content[0].text)
      .toBe(`Drew ${ATLAS_SUBJECT_ID}, but the tracks did not load, so the map did not move.`);
  });

  test('leaves the map alone when the window\'s track does not load, whatever shorter one is stored', async () => {
    state.data.tracks = {
      [ATLAS_SUBJECT_ID]: createAtlasTrack(
        [{ coordinates: [36, -1], time: '2026-12-02T00:00:00.000Z' }],
        { since: '2026-11-30T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' }
      ),
    };
    const toolContextMock = createToolContextMock(state);
    const viewBefore = readMapView(toolContextMock.environment.map);
    jest.spyOn(toolContextMock.context, 'waitForTracks').mockResolvedValue(false);

    const result = await showSubjectTrackData(
      toolContextMock.context,
      { ids: [ATLAS_SUBJECT_ID], since: '2026-11-03T00:00:00.000Z' },
      layer
    );

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
    expect(result.content[0].text).toMatch(/but the tracks did not load, so the map did not move/);
    expect(readMapView(toolContextMock.environment.map)).toEqual(viewBefore);
  });

  test('moves the map to the tracks that loaded, and says the others did not', async () => {
    delete state.data.tracks[ATLAS_OTHER_SUBJECT_ID];
    const toolContextMock = createToolContextMock(state);
    jest.spyOn(toolContextMock.context, 'waitForTracks').mockResolvedValue(false);

    const result = await showSubjectTrackData(
      toolContextMock.context,
      { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] },
      layer
    );

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text).toBe(`Drew ${ATLAS_SUBJECT_ID} and ${ATLAS_OTHER_SUBJECT_ID}, and moved the map `
      + 'to the tracks that loaded; the others did not load in time.');
  });

  test('moves the map only to the tracks whose window loaded, leaving out a shorter one stored earlier', async () => {
    state.data.tracks = {
      [ATLAS_OTHER_SUBJECT_ID]: createAtlasTrack(
        [{ coordinates: [10, 40], time: '2026-12-02T00:00:00.000Z' }],
        { since: '2026-11-30T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' }
      ),
      [ATLAS_SUBJECT_ID]: createAtlasTrack([
        { coordinates: [36, -1], time: '2026-12-02T00:00:00.000Z' },
        { coordinates: [36.2, -1.2], time: '2026-11-10T00:00:00.000Z' },
      ], FETCHED_DATE_RANGE),
    };
    const toolContextMock = createToolContextMock(state);
    jest.spyOn(toolContextMock.context, 'waitForTracks').mockResolvedValue(false);

    const result = await showSubjectTrackData(
      toolContextMock.context,
      { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID], since: '2026-11-03T00:00:00.000Z' },
      layer
    );
    const view = readMapView(toolContextMock.environment.map);

    expect(result.content[0].text).toMatch(/and moved the map to the tracks that loaded; the others did not load/);
    expect(view.center[0]).toBeCloseTo(36.1);
    expect(view.center[1]).toBeCloseTo(-1.1);
  });

  test('frames the one subject whose track loaded, when the layer frames a single subject', async () => {
    delete state.data.tracks[ATLAS_OTHER_SUBJECT_ID];
    layer.shouldFrameSingleSubject = true;
    const toolContextMock = createToolContextMock(state);
    jest.spyOn(toolContextMock.context, 'waitForTracks').mockResolvedValue(false);

    await showSubjectTrackData(toolContextMock.context, { ids: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }, layer);

    expect(toolContextMock.environment.map.getZoom()).toBe(SUBJECT_ZOOM);
    expect(toolContextMock.environment.map.project([36, -1]).y).toBeCloseTo(MAP_CANVAS_SIZE.height * 2 / 3);
  });

  test('refuses, showing nothing, when no subject can show the layer', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ is_static: true });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectTrackData(toolContextMock.context, { ids: [ATLAS_SUBJECT_ID] }, layer);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(layer.show).not.toHaveBeenCalled();
  });
});
