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

  test('frames a single subject at its latest drawn position, below the visible map\'s centre', async () => {
    const map = toolContextMock.environment.map;

    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID], { shouldFrameSingleSubject: true });
    const framingPadding = toolContextMock.context.calcFramingPadding();
    const latestPixel = map.project([37, -2]);

    expect(map.getZoom()).toBeLessThan(SUBJECT_ZOOM);
    expect(latestPixel.x).toBeCloseTo(
      framingPadding.left + (MAP_CANVAS_SIZE.width - framingPadding.left - framingPadding.right) / 2
    );
    expect(latestPixel.y).toBeCloseTo(MAP_CANVAS_SIZE.height * 2 / 3);
  });

  test.each([
    ['north', [[36, -1], [36.02, -1.25], [36, -1.5]]],
    ['south', [[36, -1.5], [36.02, -1.25], [36, -1]]],
  ])('shows every position of a single subject\'s track whose latest position is its %s end', async (_, positions) => {
    toolContextMock = createToolContextMock(createAtlasToolsState({
      data: {
        tracks: {
          [ATLAS_SUBJECT_ID]: createAtlasTrack(positions.map((coordinates, index) => ({
            coordinates,
            time: new Date(Date.UTC(2026, 11, 2 - index)).toISOString(),
          })), FETCHED_DATE_RANGE),
        },
      },
      view: { trackSettings: { length: 7, origin: 'CUSTOM_LENGTH', sessionLengthAndOrigin: null } },
    }));
    const map = toolContextMock.environment.map;

    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID], { shouldFrameSingleSubject: true });
    const framingPadding = toolContextMock.context.calcFramingPadding();

    expect(map.project(positions[0]).y).toBeCloseTo(MAP_CANVAS_SIZE.height * 2 / 3);
    positions.forEach((position) => {
      const pixel = map.project(position);

      expect(pixel.x).toBeGreaterThanOrEqual(framingPadding.left);
      expect(pixel.x).toBeLessThanOrEqual(MAP_CANVAS_SIZE.width - framingPadding.right);
      expect(pixel.y).toBeGreaterThanOrEqual(0);
      expect(pixel.y).toBeLessThanOrEqual(MAP_CANVAS_SIZE.height);
    });
  });

  test('leaves the map alone when no drawn position is left', async () => {
    toolContextMock = createToolContextMock(createAtlasToolsState());
    const viewBefore = readMapView(toolContextMock.environment.map);

    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID]);

    expect(isMoved).toBe(false);
    expect(readMapView(toolContextMock.environment.map)).toEqual(viewBefore);
  });
});
