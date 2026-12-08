import { persistReducer, REHYDRATE } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import { generateStorageConfig } from '../../reducers/storage-config';
import { LAYER_IDS } from '../../constants';
import {
  displayMapNamesReducer,
  mapLabelPreferencesMigrations,
  INITIAL_MAP_CLUSTER_STATE,
  mapClusterConfigReducer,
  SET_MAP_CLUSTER_DATA,
  SET_SHOW_MAP_CLUSTER_POLYGONS,
  setMapClusterData,
  setShowMapClusterPolygons
} from './';

describe('Ducks - Map UI', () => {
  test('setMapClusterData dispatches the SET_MAP_CLUSTER_DATA action', async () => {
    expect(setMapClusterData({ events: false, subjects: false })).toEqual({
      payload: {
        events: false,
        subjects: false,
      },
      type: SET_MAP_CLUSTER_DATA,
    });
  });

  test('setShowMapClusterPolygons dispatches the SET_SHOW_MAP_CLUSTER_POLYGONS action', async () => {
    expect(setShowMapClusterPolygons(false)).toEqual({
      payload: false,
      type: SET_SHOW_MAP_CLUSTER_POLYGONS,
    });
  });

  describe('mapClusterConfigReducer', () => {
    test('returns the initial state', async () => {
      expect(mapClusterConfigReducer(undefined, {})).toEqual(INITIAL_MAP_CLUSTER_STATE);
    });

    test('handles a SET_MAP_CLUSTER_DATA action', async () => {
      const action = {
        payload: {
          events: false,
          subjects: false,
        },
        type: SET_MAP_CLUSTER_DATA,
      };
      const expectedState = {
        data: {
          events: false,
          subjects: false,
        },
        showPolygons: true,
      };

      expect(mapClusterConfigReducer(INITIAL_MAP_CLUSTER_STATE, action)).toEqual(expectedState);
    });

    test('handles a SET_SHOW_MAP_CLUSTER_POLYGONS action', async () => {
      const action = {
        payload: false,
        type: SET_SHOW_MAP_CLUSTER_POLYGONS,
      };
      const expectedState = {
        data: {
          events: true,
          subjects: true,
        },
        showPolygons: false,
      };

      expect(mapClusterConfigReducer(INITIAL_MAP_CLUSTER_STATE, action)).toEqual(expectedState);
    });
  });

  describe('displayMapNamesReducer', () => {
    const OLDER_PERSISTED_STATE = {
      [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: false },
      [LAYER_IDS.PATROL_SYMBOLS]: { key: 'patrols', enabled: true },
      [LAYER_IDS.STATIC_SENSOR]: { key: 'stationary_subjects', enabled: true },
      [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: false },
      _persist: { rehydrated: true, version: -1 },
    };

    const rehydrate = async (persistedState) => {
      const storageConfig = generateStorageConfig('mapLabelPreferences', storage, 0, mapLabelPreferencesMigrations);
      const persistedDisplayMapNamesReducer = persistReducer(storageConfig, displayMapNamesReducer);

      const initialState = persistedDisplayMapNamesReducer(undefined, { type: '@@INIT' });

      return persistedDisplayMapNamesReducer(initialState, {
        key: 'mapLabelPreferences',
        payload: await storageConfig.migrate(persistedState, storageConfig.version),
        type: REHYDRATE,
      });
    };

    test('leaves the features names off for a new user', () => {
      expect(displayMapNamesReducer(undefined, { type: '@@INIT' })[LAYER_IDS.SPATIAL_FEATURE_LABELS])
        .toEqual({ key: 'features', enabled: false });
    });

    test('keeps the default of a marker names option missing from an older persisted state', async () => {
      const state = await rehydrate(OLDER_PERSISTED_STATE);

      expect(state).toEqual(expect.objectContaining({
        [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: false },
        [LAYER_IDS.PATROL_SYMBOLS]: { key: 'patrols', enabled: true },
        'spatial-features-labels': { key: 'features', enabled: false },
        [LAYER_IDS.STATIC_SENSOR]: { key: 'stationary_subjects', enabled: true },
        [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: false },
      }));
    });

    test('turns the features names on for an older persisted state that had every other name on', async () => {
      const state = await rehydrate({
        [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: true },
        [LAYER_IDS.PATROL_SYMBOLS]: { key: 'patrols', enabled: true },
        [LAYER_IDS.STATIC_SENSOR]: { key: 'stationary_subjects', enabled: true },
        [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: true },
        _persist: { rehydrated: true, version: -1 },
      });

      expect(state['spatial-features-labels']).toEqual({ key: 'features', enabled: true });
    });

    test('turns the features names on for a stored state with every other name on and no persist version', async () => {
      const state = await rehydrate({
        [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: true },
        [LAYER_IDS.PATROL_SYMBOLS]: { key: 'patrols', enabled: true },
        [LAYER_IDS.STATIC_SENSOR]: { key: 'stationary_subjects', enabled: true },
        [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: true },
      });

      expect(state['spatial-features-labels']).toEqual({ key: 'features', enabled: true });
    });

    test('does not migrate a persisted state already at the current version again', async () => {
      const state = await rehydrate({
        [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: true },
        [LAYER_IDS.PATROL_SYMBOLS]: { key: 'patrols', enabled: true },
        [LAYER_IDS.STATIC_SENSOR]: { key: 'stationary_subjects', enabled: true },
        [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: true },
        _persist: { rehydrated: true, version: 0 },
      });

      expect(state['spatial-features-labels']).toEqual({ key: 'features', enabled: false });
    });

    test('keeps the features names of a persisted state that already has them', async () => {
      const state = await rehydrate({
        ...OLDER_PERSISTED_STATE,
        [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: true },
        [LAYER_IDS.SPATIAL_FEATURE_LABELS]: { key: 'features', enabled: false },
        [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: true },
      });

      expect(state['spatial-features-labels']).toEqual({ key: 'features', enabled: false });
    });
  });
});
