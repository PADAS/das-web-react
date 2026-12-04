import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import { MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';
import { SUBJECT_ZOOM } from '../constants';

import fitMapToTracks from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };

describe('AtlasTools - utils - fitMapToTracks', () => {
  let toolContextMock, warn;
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['clearInterval', 'clearTimeout', 'setInterval', 'setTimeout'],
      now: new Date('2026-12-03T00:00:00.000Z'),
    });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    toolContextMock = createToolContextMock(createAtlasToolsState({
      data: {
        tracks: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasTrack([
            { coordinates: [38, -3], time: '2026-12-01T00:00:00.000Z' },
          ], FETCHED_DATE_RANGE),
          [ATLAS_SUBJECT_ID]: createAtlasTrack([
            { coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' },
            { coordinates: [36, -1], time: '2026-11-30T00:00:00.000Z' },
            { coordinates: [10, 10], time: '2026-11-02T00:00:00.000Z' },
          ], FETCHED_DATE_RANGE),
        },
      },
      view: { trackSettings: { length: 7, origin: 'CUSTOM_LENGTH', sessionLengthAndOrigin: null } },
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
  });

  test('fits the map to the positions the map draws for every subject', async () => {
    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);
    const view = readMapView(toolContextMock.environment.map);

    expect(isMoved).toBe(true);
    expect(view.center[0]).toBeCloseTo(37);
    expect(view.center[1]).toBeCloseTo(-2);
  });

  test('frames a single subject at its latest drawn position, a zoom step out from its track', async () => {
    const map = toolContextMock.environment.map;

    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID], { shouldFrameSingleSubject: true });
    const latestPixel = map.project([37, -2]);
    const earliestPixel = map.project([36, -1]);

    expect(map.getZoom()).toBeLessThan(SUBJECT_ZOOM);
    expect(latestPixel.y).toBeCloseTo(MAP_CANVAS_SIZE.height * 2 / 3);
    expect(earliestPixel.x).toBeGreaterThan(0);
    expect(earliestPixel.y).toBeGreaterThan(0);
  });

  test('leaves the map alone when no drawn position is left', async () => {
    toolContextMock = createToolContextMock(createAtlasToolsState());
    const viewBefore = readMapView(toolContextMock.environment.map);

    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID]);

    expect(isMoved).toBe(false);
    expect(readMapView(toolContextMock.environment.map)).toEqual(viewBefore);
  });
});
