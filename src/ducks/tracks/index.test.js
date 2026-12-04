import { setTimeSliderState } from '../timeslider';
import { SOCKET_SUBJECT_STATUS } from '../subjects';

import tracksReducer, {
  INITIAL_TRACK_SETTINGS_STATE,
  SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH,
  SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE,
  SET_TRACK_SETTINGS_LENGTH,
  SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE,
  SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN,
  SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN_WHILE_TIME_SLIDER_IS_OPEN,
  setDefaultCustomTrackLength,
  setIsTimeOfDayColoringActive,
  setTimeOfDayTimeZone,
  setTrackLength,
  setTrackLengthOrigin,
  setTrackLengthOriginWhileTimeSliderIsOpen,
  TRACK_LENGTH_ORIGINS,
  trackSettingsPersistenceConfig,
  trackSettingsReducer,
} from './';

jest.mock('../../store');

describe('Ducks - Tracks', () => {
  test('setDefaultCustomTrackLength dispatches the SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH action', () => {
    expect(setDefaultCustomTrackLength(60))
      .toEqual({ payload: 60, type: SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH });
  });

  test('setIsTimeOfDayColoringActive dispatches the SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE action', () => {
    expect(setIsTimeOfDayColoringActive(true))
      .toEqual({ payload: true, type: SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE });
  });

  test('setTimeOfDayTimeZone dispatches the SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE action', () => {
    expect(setTimeOfDayTimeZone('America/Mexico_City'))
      .toEqual({ payload: 'America/Mexico_City', type: SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE });
  });

  test('setTrackLength dispatches the SET_TRACK_SETTINGS_LENGTH action', () => {
    expect(setTrackLength(60)).toEqual({ payload: 60, type: SET_TRACK_SETTINGS_LENGTH });
  });

  test('setTrackLengthOrigin dispatches the SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN action', () => {
    expect(setTrackLengthOrigin(TRACK_LENGTH_ORIGINS.EVENT_FILTER))
      .toEqual({ payload: TRACK_LENGTH_ORIGINS.EVENT_FILTER, type: SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN });
  });

  test('setTrackLengthOriginWhileTimeSliderIsOpen dispatches its action', () => {
    expect(setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER)).toEqual({
      payload: TRACK_LENGTH_ORIGINS.EVENT_FILTER,
      type: SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN_WHILE_TIME_SLIDER_IS_OPEN,
    });
  });

  describe('trackSettingsReducer', () => {
    test('returns the initial state', async () => {
      expect(trackSettingsReducer(undefined, {})).toEqual(INITIAL_TRACK_SETTINGS_STATE);
    });

    test('handles a SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH action', async () => {
      const action = { payload: 60, type: SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH };
      const expectedState = {
        defaultCustomTrackLength: 60,
        isTimeOfDayColoringActive: false,
        length: 21,
        origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
        originBeforeTimeSlider: null,
        timeOfDayTimeZone: null,
      };

      expect(trackSettingsReducer(INITIAL_TRACK_SETTINGS_STATE, action)).toEqual(expectedState);
    });

    test('handles a SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE action', async () => {
      const action = { payload: true, type: SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE };
      const expectedState = {
        defaultCustomTrackLength: undefined,
        isTimeOfDayColoringActive: true,
        length: 21,
        origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
        originBeforeTimeSlider: null,
        timeOfDayTimeZone: null,
      };

      expect(trackSettingsReducer(INITIAL_TRACK_SETTINGS_STATE, action)).toEqual(expectedState);
    });

    test('handles a SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE action', async () => {
      const action = { payload: 'America/Mexico_City', type: SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE };
      const expectedState = {
        defaultCustomTrackLength: undefined,
        isTimeOfDayColoringActive: false,
        length: 21,
        origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
        originBeforeTimeSlider: null,
        timeOfDayTimeZone: 'America/Mexico_City',
      };

      expect(trackSettingsReducer(INITIAL_TRACK_SETTINGS_STATE, action)).toEqual(expectedState);
    });

    test('handles a SET_TRACK_SETTINGS_LENGTH action', async () => {
      const action = { payload: 60, type: SET_TRACK_SETTINGS_LENGTH };
      const expectedState = {
        defaultCustomTrackLength: undefined,
        isTimeOfDayColoringActive: false,
        length: 60,
        origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
        originBeforeTimeSlider: null,
        timeOfDayTimeZone: null,
      };

      expect(trackSettingsReducer(INITIAL_TRACK_SETTINGS_STATE, action)).toEqual(expectedState);
    });

    test('handles a SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN action', async () => {
      const action = { payload: TRACK_LENGTH_ORIGINS.EVENT_FILTER, type: SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN };
      const expectedState = {
        defaultCustomTrackLength: undefined,
        isTimeOfDayColoringActive: false,
        length: 21,
        origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER,
        originBeforeTimeSlider: null,
        timeOfDayTimeZone: null,
      };

      expect(trackSettingsReducer(INITIAL_TRACK_SETTINGS_STATE, action)).toEqual(expectedState);
    });
    test('switches the origin while the time slider is open and restores it when the slider closes', () => {
      const openState = [
        setTimeSliderState(true),
        setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER),
        setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER),
      ].reduce(trackSettingsReducer, INITIAL_TRACK_SETTINGS_STATE);

      expect(openState.origin).toBe(TRACK_LENGTH_ORIGINS.EVENT_FILTER);
      expect(trackSettingsReducer(openState, setTimeSliderState(false))).toEqual(INITIAL_TRACK_SETTINGS_STATE);
    });

    test('keeps the origin the user picks while the time slider is open after it closes', () => {
      const state = [
        setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER),
        setTrackLengthOrigin(TRACK_LENGTH_ORIGINS.EVENT_FILTER),
        setTimeSliderState(false),
      ].reduce(trackSettingsReducer, INITIAL_TRACK_SETTINGS_STATE);

      expect(state).toEqual({ ...INITIAL_TRACK_SETTINGS_STATE, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER });
    });

    test('leaves the state alone when the time slider closes without a switched origin', () => {
      const state = { ...INITIAL_TRACK_SETTINGS_STATE, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER };

      expect(trackSettingsReducer(state, setTimeSliderState(false))).toBe(state);
    });
  });

  describe('trackSettingsPersistenceConfig', () => {
    test('stores the user\'s own origin while the time slider has switched it', () => {
      const state = trackSettingsReducer(
        INITIAL_TRACK_SETTINGS_STATE,
        setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER)
      );
      const transform = trackSettingsPersistenceConfig.transforms[0];

      expect(transform.in(state.origin, 'origin', state)).toBe(TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH);
      expect(trackSettingsPersistenceConfig.blacklist).toContain('originBeforeTimeSlider');
    });

    test('stores the origin as it is otherwise', () => {
      const state = { ...INITIAL_TRACK_SETTINGS_STATE, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER };
      const transform = trackSettingsPersistenceConfig.transforms[0];

      expect(transform.in(state.origin, 'origin', state)).toBe(TRACK_LENGTH_ORIGINS.EVENT_FILTER);
    });
  });

  describe('tracksReducer', () => {
    test('leaves a track fetched with no positions alone when its subject reports one', () => {
      const state = {
        subject123: {
          fetchedDateRange: { since: '2026-04-13T01:00:00.000Z' },
          points: { features: [], type: 'FeatureCollection' },
          track: { features: [], type: 'FeatureCollection' },
        },
      };
      const action = {
        payload: {
          geometry: { coordinates: [1, 2], type: 'Point' },
          properties: {
            coordinateProperties: { time: '2026-04-13T02:00:00.000Z' },
            id: 'subject123',
          },
          type: 'Feature',
        },
        type: SOCKET_SUBJECT_STATUS,
      };

      expect(tracksReducer(state, action)).toBe(state);
    });
  });
});
