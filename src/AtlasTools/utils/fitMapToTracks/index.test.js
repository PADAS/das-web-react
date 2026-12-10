import {
  ATLAS_JUMP_PADDING,
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import { createAnimatedMapMock, MAP_CANVAS_SIZE, MAP_CONTAINER_TOP_PIXELS } from '../../../__test-helpers/mocks';
import { SUBJECT_ZOOM } from '../constants';
import { TIME_SLIDER_ID } from '../../../constants';

import fitMapToTracks, { FRAMED_TRACK_PADDING_PIXELS } from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };
const MAP_CONTAINER_BOTTOM_PIXELS = MAP_CONTAINER_TOP_PIXELS + MAP_CANVAS_SIZE.height;
const TIME_SLIDER_INSET_PIXELS = 84;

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

  const mountTimeSlider = (top = MAP_CONTAINER_BOTTOM_PIXELS - TIME_SLIDER_INSET_PIXELS) => {
    const timeSlider = document.createElement('div');
    timeSlider.id = TIME_SLIDER_ID;
    jest.spyOn(timeSlider, 'getBoundingClientRect').mockReturnValue({
      bottom: top + 60,
      height: 60,
      left: 100,
      top,
      width: 560,
    });
    document.body.append(timeSlider);
  };

  afterEach(() => {
    document.getElementById(TIME_SLIDER_ID)?.remove();
    jest.useRealTimers();
    warn.mockRestore();
  });

  test('fits the map flat and north up to the positions the map draws for every subject', async () => {
    toolContextMock = createToolContextMock(toolContextMock.store.getState(), {
      environment: { map: createAnimatedMapMock({ bearing: 30, pitch: 45 }) },
    });
    const map = toolContextMock.environment.map;

    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);
    const view = readMapView(map);

    expect(isMoved).toBe(true);
    expect(view.center[0]).toBeCloseTo(37);
    expect(view.center[1]).toBeCloseTo(-2);
    expect(map.getBearing()).toBe(0);
    expect(map.getPitch()).toBe(0);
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
    ['north', [[36, -1], [36, -0.9]], () => FRAMED_TRACK_PADDING_PIXELS],
    [
      'south',
      [[36, -1], [36, -1.1]],
      (framingPadding) => MAP_CANVAS_SIZE.height - framingPadding.bottom - FRAMED_TRACK_PADDING_PIXELS,
    ],
  ])('fits a single subject\'s track running %s of its latest position up to the map\'s edge', async (
    _,
    positions,
    calcExpectedEndY
  ) => {
    await frameSingleTrack(positions);
    const framingPadding = toolContextMock.context.calcFramingPadding();

    expect(toolContextMock.environment.map.project(positions[1]).y).toBeCloseTo(calcExpectedEndY(framingPadding), 0);
  });

  test.each([
    ['closed', false, 0],
    ['open', true, TIME_SLIDER_INSET_PIXELS],
  ])('fits a single subject\'s track running south up to the time slider\'s top while it is %s', async (
    _,
    isTimeSliderOpen,
    timeSliderInsetPixels
  ) => {
    if (isTimeSliderOpen) mountTimeSlider();
    const positions = [[36, -1], [36, -1.1]];

    await frameSingleTrack(positions);
    const framingPadding = toolContextMock.context.calcFramingPadding();

    expect(toolContextMock.environment.map.project(positions[1]).y).toBeCloseTo(
      MAP_CANVAS_SIZE.height - framingPadding.bottom - timeSliderInsetPixels - FRAMED_TRACK_PADDING_PIXELS,
      0
    );
  });

  test.each([
    ['closed', false, 0],
    ['open', true, TIME_SLIDER_INSET_PIXELS],
  ])('keeps the tracks of several subjects above the time slider while it is %s', async (
    _,
    isTimeSliderOpen,
    timeSliderInsetPixels
  ) => {
    if (isTimeSliderOpen) mountTimeSlider();
    const map = toolContextMock.environment.map;

    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);

    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith(
      expect.any(Array),
      undefined,
      expect.objectContaining({ bottomInsetPixels: timeSliderInsetPixels })
    );
    expect(map.fitBounds).toHaveBeenCalledWith(expect.any(Array), expect.objectContaining({
      padding: { ...ATLAS_JUMP_PADDING, bottom: ATLAS_JUMP_PADDING.bottom + timeSliderInsetPixels },
    }));
  });

  test('leaves no inset for a time slider below the map', async () => {
    mountTimeSlider(MAP_CONTAINER_BOTTOM_PIXELS + 10);

    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);

    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith(
      expect.any(Array),
      undefined,
      expect.objectContaining({ bottomInsetPixels: 0 })
    );
  });

  test.each([
    [844, 346],
    [740, 290],
    [740, 260],
  ])('keeps every position of a track running south above the open time slider on a %ix%i map', async (
    width,
    height
  ) => {
    const map = createAnimatedMapMock({ canvasSize: { height, width } });
    const positions = [[36, -1], [36.005, -1.05], [36, -1.1]];
    const timeSliderTop = height - TIME_SLIDER_INSET_PIXELS;
    mountTimeSlider(MAP_CONTAINER_TOP_PIXELS + timeSliderTop);

    await frameSingleTrack(positions, map);
    const framingPadding = toolContextMock.context.calcFramingPadding();

    expect(map.project(positions[0]).y)
      .toBeCloseTo(framingPadding.top + (timeSliderTop - framingPadding.top) / 2, 0);
    positions.forEach((position) => {
      expect(map.project(position).y).toBeLessThanOrEqual(timeSliderTop - FRAMED_TRACK_PADDING_PIXELS + 0.5);
    });
  });

  test.each([
    [800, 600, 10.368127588238359, [36.012236098739535, -0.946799570697672]],
    [844, 346, 9.507025694060047, [36.02222595713075, -0.9444351071731241]],
  ])('frames a track running south on a %ix%i map as before while the time slider is closed', async (
    width,
    height,
    expectedZoom,
    expectedCenter
  ) => {
    const map = createAnimatedMapMock({ canvasSize: { height, width } });

    await frameSingleTrack([[36, -1], [36.005, -1.05], [36, -1.1]], map);
    const view = readMapView(map);

    expect(view.zoom).toBeCloseTo(expectedZoom, 9);
    expect(view.center[0]).toBeCloseTo(expectedCenter[0], 9);
    expect(view.center[1]).toBeCloseTo(expectedCenter[1], 9);
  });

  test('frames a single subject at the subject zoom when the map has no room for its track', async () => {
    const map = createAnimatedMapMock({ canvasSize: { height: 0, width: 0 } });

    await frameSingleTrack([[36, -1], [36, -1.1]], map);

    expect(map.flyTo).toHaveBeenCalledWith(expect.objectContaining({ zoom: SUBJECT_ZOOM }));
  });

  test('frames a single subject\'s track at 60°N a zoom level further out than at the equator', async () => {
    const equatorZoom = await frameSingleTrack([[36, 0], [36, 0.1]]);
    const highLatitudeZoom = await frameSingleTrack([[36, 60], [36, 60.1]]);

    expect(highLatitudeZoom).toBeCloseTo(equatorZoom - 1, 1);
  });

  test('flies flat and north up to a single subject\'s track, keeping the user\'s view for Back', async () => {
    const map = createAnimatedMapMock({ bearing: 30, pitch: 45 });

    await frameSingleTrack([[36, -1], [36, -1.1]], map);

    expect(map.getBearing()).toBe(0);
    expect(map.getPitch()).toBe(0);
    expect(toolContextMock.environment.history.entries[0].state.atlasCamera).toMatchObject({ bearing: 30, pitch: 45 });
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
