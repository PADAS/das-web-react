import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import {
  INITIAL_TRACK_SETTINGS_STATE,
  setTrackLength,
  setTrackLengthOrigin,
  setTrackLengthOriginWhileTimeSliderIsOpen,
  TRACK_LENGTH_ORIGINS,
  trackSettingsPersistenceConfig,
  trackSettingsReducer,
} from '../../../ducks/tracks';
import setTimeSliderAt from '../setTimeSliderAt';
import { setTimeSliderState } from '../../../ducks/timeslider';

import applyTrackWindow from './';

jest.mock('../setTimeSliderAt', () => jest.fn());

const NOW = new Date('2026-12-03T12:00:00Z');

describe('AtlasTools - utils - applyTrackWindow', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    setTimeSliderAt.mockImplementation(async () => {});
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const createContextMock = (view) => createToolContextMock(createAtlasToolsState({ view }));

  test('changes nothing without a since', async () => {
    const toolContextMock = createContextMock();

    expect(await applyTrackWindow(toolContextMock.context, {})).toBe('');
    expect(toolContextMock.store.getActions()).toEqual([]);
  });

  test('sets a custom track length reaching back to since for a window that ends now', async () => {
    const toolContextMock = createContextMock();

    const text = await applyTrackWindow(toolContextMock.context, { since: '2026-11-30T00:00:00.000Z', until: null });

    expect(toolContextMock.store.getActions()).toEqual([
      setTrackLengthOrigin(TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH),
      setTrackLength(4),
    ]);
    expect(text).toBe(' Track Settings now show 4 days of track.');
    expect(setTimeSliderAt).not.toHaveBeenCalled();
  });

  test('closes the time slider for a window that ends within the last hour, as track length reaches back from now', async () => {
    const toolContextMock = createContextMock({ timeSliderState: { active: true, virtualDate: null } });

    const text = await applyTrackWindow(toolContextMock.context, {
      since: '2026-12-03T00:00:00.000Z',
      until: '2026-12-03T11:30:00.000Z',
    });

    expect(toolContextMock.store.getActions()[0]).toEqual(setTimeSliderState(false));
    expect(text).toBe(' Track Settings now show 1 day of track, and the time slider is closed.');
  });

  test('opens the time slider over a past window, at its end', async () => {
    const toolContextMock = createContextMock();
    const params = { since: '2026-11-20T00:00:00.000Z', until: '2026-11-22T00:00:00.000Z' };

    const text = await applyTrackWindow(toolContextMock.context, params);

    expect(setTimeSliderAt).toHaveBeenCalledWith(expect.anything(), {
      dateRange: { lower: params.since, upper: params.until },
      virtualDate: params.until,
    });
    expect(toolContextMock.store.getActions()).toEqual([]);
    expect(text).toBe(' The Events filter\'s date range is now 2026-11-20T00:00:00.000Z to 2026-11-22T00:00:00.000Z, '
      + 'with the time slider at its end.');
  });

  test('lets tracks span a past window longer than the track length only while the slider is open', async () => {
    const toolContextMock = createContextMock({
      trackSettings: { ...INITIAL_TRACK_SETTINGS_STATE, length: 3 },
    });

    const text = await applyTrackWindow(toolContextMock.context, {
      since: '2026-11-01T00:00:00.000Z',
      until: '2026-11-22T00:00:00.000Z',
    });

    expect(toolContextMock.store.getActions())
      .toEqual([setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER)]);
    expect(text).toMatch(/while the slider is open, tracks span that range rather than the 3 days of Track Settings\.$/);
  });

  test('leaves the stored Track Settings as the user set them after a past window', async () => {
    const toolContextMock = createContextMock({
      trackSettings: { ...INITIAL_TRACK_SETTINGS_STATE, length: 3 },
    });

    await applyTrackWindow(toolContextMock.context, { since: '2026-11-01T00:00:00.000Z', until: '2026-11-22T00:00:00.000Z' });
    const trackSettings = toolContextMock.store.getActions()
      .reduce(trackSettingsReducer, { ...INITIAL_TRACK_SETTINGS_STATE, length: 3 });
    const storedOrigin = trackSettingsPersistenceConfig.transforms[0].in(trackSettings.origin, 'origin', trackSettings);

    expect(trackSettings.origin).toBe(TRACK_LENGTH_ORIGINS.EVENT_FILTER);
    expect(storedOrigin).toBe(TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH);
    expect(trackSettingsReducer(trackSettings, setTimeSliderState(false)).origin).toBe(TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH);
  });
});
