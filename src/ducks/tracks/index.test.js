import { combineReducers, legacy_createStore as createStore } from 'redux';
import { persistReducer, persistStore } from 'redux-persist';

import { selectTrackSettings } from '../../selectors/tracks';
import { setTimeSliderState } from '../timeslider';
import { SOCKET_SUBJECT_STATUS } from '../subjects';

import tracksReducer, {
  INITIAL_TRACK_SETTINGS_STATE,
  SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH,
  SET_TRACK_SETTINGS_FOR_SESSION,
  SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE,
  SET_TRACK_SETTINGS_LENGTH,
  SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE,
  SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN,
  setDefaultCustomTrackLength,
  setIsTimeOfDayColoringActive,
  setTimeOfDayTimeZone,
  setTrackLength,
  setTrackLengthOrigin,
  setTrackSettingsForSession,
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

  test('setTrackSettingsForSession dispatches the SET_TRACK_SETTINGS_FOR_SESSION action', () => {
    expect(setTrackSettingsForSession({ length: 7 })).toEqual({
      payload: { length: 7 },
      type: SET_TRACK_SETTINGS_FOR_SESSION,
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
        timeOfDayTimeZone: null,
        sessionLengthAndOrigin: null,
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
        timeOfDayTimeZone: null,
        sessionLengthAndOrigin: null,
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
        timeOfDayTimeZone: 'America/Mexico_City',
        sessionLengthAndOrigin: null,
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
        timeOfDayTimeZone: null,
        sessionLengthAndOrigin: null,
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
        timeOfDayTimeZone: null,
        sessionLengthAndOrigin: null,
      };

      expect(trackSettingsReducer(INITIAL_TRACK_SETTINGS_STATE, action)).toEqual(expectedState);
    });
    test('sets the length and origin for the session, keeping the user\'s own', () => {
      const state = [
        setTrackSettingsForSession({ length: 7 }),
        setTrackSettingsForSession({ origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER }),
      ].reduce(trackSettingsReducer, INITIAL_TRACK_SETTINGS_STATE);

      expect(state).toEqual({
        ...INITIAL_TRACK_SETTINGS_STATE,
        sessionLengthAndOrigin: { length: 7, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER },
      });
    });

    test('restores the user\'s own length and origin when the time slider closes', () => {
      const state = [
        setTimeSliderState(true),
        setTrackSettingsForSession({ length: 7, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER }),
        setTimeSliderState(false),
      ].reduce(trackSettingsReducer, INITIAL_TRACK_SETTINGS_STATE);

      expect(state).toEqual(INITIAL_TRACK_SETTINGS_STATE);
    });

    test('keeps the custom length the user types during a session, as their own', () => {
      const state = [
        setTrackSettingsForSession({ length: 300, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH }),
        setTrackLength(30),
        setTimeSliderState(false),
      ].reduce(trackSettingsReducer, { ...INITIAL_TRACK_SETTINGS_STATE, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER });

      expect(state).toEqual({
        ...INITIAL_TRACK_SETTINGS_STATE,
        length: 30,
        origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
      });
    });

    test('keeps the origin the user picks during the session, restoring their own length', () => {
      const state = [
        setTrackSettingsForSession({ length: 7, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER }),
        setTrackLengthOrigin(TRACK_LENGTH_ORIGINS.EVENT_FILTER),
        setTimeSliderState(false),
      ].reduce(trackSettingsReducer, INITIAL_TRACK_SETTINGS_STATE);

      expect(state).toEqual({ ...INITIAL_TRACK_SETTINGS_STATE, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER });
    });

    test('keeps the session while the length follows the event filter', () => {
      const state = [
        setTrackSettingsForSession({ origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER }),
        setTrackLength(90),
      ].reduce(trackSettingsReducer, INITIAL_TRACK_SETTINGS_STATE);

      expect(state).toEqual({
        ...INITIAL_TRACK_SETTINGS_STATE,
        sessionLengthAndOrigin: { length: 90, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER },
      });
    });

    test('leaves the state alone when the time slider closes without a session', () => {
      const state = { ...INITIAL_TRACK_SETTINGS_STATE, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER };

      expect(trackSettingsReducer(state, setTimeSliderState(false))).toBe(state);
    });
  });

  describe('trackSettingsPersistenceConfig', () => {
    let storedItems;
    beforeEach(() => {
      storedItems = {};
    });

    const createPersistedStore = async () => {
      const storage = {
        getItem: (key) => Promise.resolve(storedItems[key] ?? null),
        removeItem: (key) => Promise.resolve(delete storedItems[key]),
        setItem: (key, value) => Promise.resolve(storedItems[key] = value),
      };
      const store = createStore(combineReducers({
        view: combineReducers({
          trackSettings: persistReducer({ ...trackSettingsPersistenceConfig, storage }, trackSettingsReducer),
        }),
      }));
      const persistor = persistStore(store);
      await new Promise((resolve) => {
        const unsubscribe = persistor.subscribe(() => {
          if (persistor.getState().bootstrapped) {
            unsubscribe();
            resolve();
          }
        });
      });

      return { persistor, store };
    };

    const readStoredTrackSettings = () => {
      const storedState = JSON.parse(storedItems[`persist:${trackSettingsPersistenceConfig.key}`]);

      return { length: JSON.parse(storedState.length), origin: JSON.parse(storedState.origin) };
    };

    test('stores the user\'s own length and origin during a session, and shows the session\'s', async () => {
      const { persistor, store } = await createPersistedStore();

      store.dispatch(setTrackSettingsForSession({ length: 7, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER }));
      await persistor.flush();

      expect(readStoredTrackSettings()).toEqual({ length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
      expect(JSON.parse(storedItems[`persist:${trackSettingsPersistenceConfig.key}`]))
        .not.toHaveProperty('sessionLengthAndOrigin');
      expect(selectTrackSettings(store.getState()))
        .toMatchObject({ length: 7, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER });
    });

    test('stores the length and origin the user types during a session', async () => {
      const { persistor, store } = await createPersistedStore();
      store.dispatch(setTrackLengthOrigin(TRACK_LENGTH_ORIGINS.EVENT_FILTER));
      store.dispatch(setTrackLength(30));
      await persistor.flush();

      store.dispatch(setTrackSettingsForSession({ length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH }));
      await persistor.flush();
      store.dispatch(setTrackLength(5));
      await persistor.flush();

      expect(readStoredTrackSettings()).toEqual({ length: 5, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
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
