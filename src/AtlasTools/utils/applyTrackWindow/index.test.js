import {
  createAtlasToolsState,
  createToolContextMock,
  mountTimeSliderMock,
} from '../../../__test-helpers/atlasTools';
import { MAX_TRACK_LENGTH, TRACK_LENGTH_ORIGINS } from '../../../ducks/tracks';
import { selectTrackSettings } from '../../../selectors/tracks';

import applyTrackWindow from './';

const USER_TRACK_SETTINGS = { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH };

describe('AtlasTools - utils - applyTrackWindow', () => {
  let state, toolContextMock, unmountTimeSlider;
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['clearInterval', 'clearTimeout', 'setInterval', 'setTimeout'],
      now: new Date('2026-12-03T12:00:00.000Z'),
    });
    state = createAtlasToolsState();
  });

  afterEach(() => {
    unmountTimeSlider();
    jest.useRealTimers();
  });

  const createMock = () => {
    toolContextMock = createToolContextMock(state);
    unmountTimeSlider = mountTimeSliderMock(toolContextMock.store);
  };

  const getState = () => toolContextMock.store.getState();

  const readTrackSettings = () => selectTrackSettings(getState());

  const readStoredTrackSettings = () => ({
    length: getState().view.trackSettings.length,
    origin: getState().view.trackSettings.origin,
  });

  test('changes nothing without a since', async () => {
    createMock();

    expect(await applyTrackWindow(toolContextMock.context, {})).toBe('');
    expect(readTrackSettings()).toMatchObject(USER_TRACK_SETTINGS);
  });

  test('leaves the time slider and the track length alone without a since', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    createMock();
    const trackSettingsBefore = readTrackSettings();

    expect(await applyTrackWindow(toolContextMock.context, {})).toBe('');
    expect(getState().view.timeSliderState.active).toBe(true);
    expect(readTrackSettings()).toBe(trackSettingsBefore);
  });

  test('reaches tracks back to since for a window that ends now, for the session only', async () => {
    createMock();

    const text = await applyTrackWindow(toolContextMock.context, { since: '2026-11-30T00:00:00.000Z', until: null });

    expect(readTrackSettings()).toMatchObject({ length: 4, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
    expect(readStoredTrackSettings()).toEqual(USER_TRACK_SETTINGS);
    expect(getState().view.timeSliderState.active).toBe(false);
    expect(text).toBe(' Tracks reach back 4 days, leaving the user\'s own Track Settings as they were, until the user '
      + 'changes them, the time slider is next closed or the page reloads.');
  });

  test('closes the time slider for a window that ends within the last hour, and says so', async () => {
    state.view.timeSliderState = { active: true, virtualDate: null };
    createMock();

    const text = await applyTrackWindow(toolContextMock.context, {
      since: '2026-12-03T00:00:00.000Z',
      until: '2026-12-03T11:30:00.000Z',
    });

    expect(getState().view.timeSliderState.active).toBe(false);
    expect(text).toBe(' Closed the time slider first. Tracks reach back 1 day, leaving the user\'s own Track '
      + 'Settings as they were, until the user changes them, the time slider is next closed or the page reloads.');
  });

  test('opens the time slider for a window that ends now but reaches back further than tracks can', async () => {
    createMock();

    await applyTrackWindow(toolContextMock.context, { since: '2025-06-01T00:00:00.000Z', until: null });

    expect(readTrackSettings().length).toBeLessThanOrEqual(MAX_TRACK_LENGTH);
    expect(getState().view.timeSliderState.active).toBe(true);
    expect(getState().data.eventFilter.filter.date_range.lower).toBe('2025-06-01T00:00:00.000Z');
  });

  test('opens the time slider over a past window, at its end, for the session only', async () => {
    createMock();
    const params = { since: '2026-11-20T00:00:00.000Z', until: '2026-11-22T00:00:00.000Z' };

    const text = await applyTrackWindow(toolContextMock.context, params);
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(getState().view.timeSliderState).toMatchObject({ active: true, virtualDate: params.until });
    expect(getState().data.eventFilter.filter.date_range).toMatchObject({ lower: params.since, upper: params.until });
    expect(text).toBe(' Opened the time slider at 2026-11-22T00:00:00.000Z, with the Events and Patrols date range at '
      + '2026-11-20T00:00:00.000Z to 2026-11-22T00:00:00.000Z; the date range and Track Settings give way to the '
      + 'user\'s own when the time slider closes, the page reloads or the user changes them.');
  });

  test('lets tracks span a past window longer than the track length set for the session', async () => {
    state.view.trackSettings = {
      ...state.view.trackSettings,
      sessionLengthAndOrigin: { length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
    };
    createMock();

    const text = await applyTrackWindow(toolContextMock.context, {
      since: '2026-11-01T00:00:00.000Z',
      until: '2026-11-11T00:00:00.000Z',
    });

    expect(text).toMatch(/ and tracks spanning it;/);
  });

  test('lets tracks span a past window longer than the track length until the slider closes', async () => {
    state.view.trackSettings = { ...state.view.trackSettings, length: 3 };
    createMock();

    const text = await applyTrackWindow(toolContextMock.context, {
      since: '2026-11-01T00:00:00.000Z',
      until: '2026-11-22T00:00:00.000Z',
    });

    expect(readTrackSettings().origin).toBe(TRACK_LENGTH_ORIGINS.EVENT_FILTER);
    expect(readStoredTrackSettings()).toEqual({ length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
    expect(text).toMatch(/ and tracks spanning it;/);

    toolContextMock.context.closeTimeSlider();

    expect(readTrackSettings()).toMatchObject({ length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
    expect(getState().data.eventFilter.filter.date_range).toEqual(state.data.eventFilter.filter.date_range);
  });
});
