import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import { createAnimatedMapMock, MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';
import { MIN_ZOOM } from '../../../constants';
import { SUBJECT_ZOOM } from '../constants';

import fitMapToTracks from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };
const FRAMED_TRACK_PADDING_PIXELS = 12;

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

  const createSingleTrackContextMock = (positions, map = createAnimatedMapMock()) => createToolContextMock(
    createAtlasToolsState({
      data: {
        tracks: {
          [ATLAS_SUBJECT_ID]: createAtlasTrack(positions.map((coordinates, index) => ({
            coordinates,
            time: new Date(Date.UTC(2026, 11, 2 - index)).toISOString(),
          })), FETCHED_DATE_RANGE),
        },
      },
      view: { trackSettings: { length: 7, origin: 'CUSTOM_LENGTH', sessionLengthAndOrigin: null } },
    }),
    { environment: { map } }
  );

  const frameSingleTrack = async (positions, map) => {
    toolContextMock = createSingleTrackContextMock(positions, map);

    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID], { shouldFrameSingleSubject: true });

    return toolContextMock.environment.map.getZoom();
  };

  const createTiltedMapMock = (center) => {
    const map = createAnimatedMapMock({ center, pitch: 45, zoom: 14 });
    const projectOnFlatMap = map.project.getMockImplementation();

    map.project.mockImplementation((lngLat) => {
      const pixel = projectOnFlatMap(lngLat);

      return pixel.y > MAP_CANVAS_SIZE.height
        ? { x: Number.MAX_VALUE, y: Number.MAX_VALUE }
        : { x: pixel.x, y: MAP_CANVAS_SIZE.height - (MAP_CANVAS_SIZE.height - pixel.y) / 2 };
    });

    return map;
  };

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
    toolContextMock = createSingleTrackContextMock(positions);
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

  test.each([
    ['west', [[36, -1], [35.9, -1]], (framingPadding) => framingPadding.left + FRAMED_TRACK_PADDING_PIXELS],
    [
      'east',
      [[36, -1], [36.1, -1]],
      (framingPadding) => MAP_CANVAS_SIZE.width - framingPadding.right - FRAMED_TRACK_PADDING_PIXELS,
    ],
  ])('fits a single subject\'s track running %s of its latest position up to the framing padding', async (
    _,
    positions,
    calcExpectedEndX
  ) => {
    await frameSingleTrack(positions);
    const framingPadding = toolContextMock.context.calcFramingPadding();

    expect(toolContextMock.environment.map.project(positions[1]).x).toBeCloseTo(calcExpectedEndX(framingPadding));
  });

  test.each([
    ['towards', [[36, -1], [36, -1.135]]],
    ['away from', [[36, -1], [36, -0.865]]],
  ])('zooms on a tilted map as on a flat one for a track running %s the viewer', async (_, positions) => {
    const flatZoom = await frameSingleTrack(positions);
    const tiltedZoom = await frameSingleTrack(positions, createTiltedMapMock(positions[0]));

    expect(tiltedZoom).toBeGreaterThan(MIN_ZOOM);
    expect(tiltedZoom).toBeCloseTo(flatZoom);
  });

  test('fits a single subject\'s track to the map as its bearing turns it', async () => {
    const northZoom = await frameSingleTrack([[36, 0], [36, 0.1]]);
    const eastZoom = await frameSingleTrack([[36, 0], [36.1, 0]], createAnimatedMapMock({ bearing: 90 }));

    expect(eastZoom).toBeCloseTo(northZoom, 3);
  });

  test.each([
    ['a single position', [[36, -1]]],
    ['positions a metre apart', [[36, -1], [36.00001, -1]]],
  ])('frames a single subject\'s track of %s at the subject zoom', async (_, positions) => {
    expect(await frameSingleTrack(positions)).toBe(SUBJECT_ZOOM);
  });

  test('leaves the map alone when no drawn position is left', async () => {
    toolContextMock = createToolContextMock(createAtlasToolsState());
    const viewBefore = readMapView(toolContextMock.environment.map);

    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID]);

    expect(isMoved).toBe(false);
    expect(readMapView(toolContextMock.environment.map)).toEqual(viewBefore);
  });
});
