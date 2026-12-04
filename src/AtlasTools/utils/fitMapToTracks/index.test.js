import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { FIT_MAX_ZOOM, SUBJECT_ZOOM } from '../constants';

import fitMapToTracks from './';

const FETCHED_DATE_RANGE = { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' };

describe('AtlasTools - utils - fitMapToTracks', () => {
  let toolContextMock, warn;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], now: new Date('2026-12-03T00:00:00Z') });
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
      view: { trackSettings: { length: 7, origin: 'CUSTOM_LENGTH', originBeforeTimeSlider: null } },
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
  });

  test('fits the map to the positions the map draws for every subject, without zooming past the fit limit', async () => {
    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);

    expect(isMoved).toBe(true);
    expect(toolContextMock.environment.jumpToLocation)
      .toHaveBeenCalledWith([[36, -3], [38, -1]], undefined, { maxZoom: FIT_MAX_ZOOM });
  });

  test('frames a single subject at its latest drawn position, a zoom step out from its track', async () => {
    await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID], { shouldFrameSingleSubject: true });

    const map = toolContextMock.environment.map;
    const trackZoom = map.cameraForBounds.mock.results[0].value.zoom;

    expect(map.cameraForBounds.mock.calls[0][0]).toEqual([[36, -2], [37, -1]]);
    expect(map.flyTo).toHaveBeenCalledWith(expect.objectContaining({
      center: [37, -2],
      zoom: Math.min(SUBJECT_ZOOM, trackZoom - 1),
    }));
  });

  test('leaves the map alone when no drawn position is left', async () => {
    toolContextMock = createToolContextMock(createAtlasToolsState());

    const isMoved = await fitMapToTracks(toolContextMock.context, [ATLAS_SUBJECT_ID]);

    expect(isMoved).toBe(false);
    expect(toolContextMock.environment.jumpToLocation).not.toHaveBeenCalled();
  });
});
