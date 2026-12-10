import { applyMiddleware, legacy_createStore as createStore } from 'redux';
import omit from 'lodash/omit';
import promiseMiddleware from 'redux-promise';
import { thunk } from 'redux-thunk';
import uniqueId from 'lodash/uniqueId';

import { MAP_LAYER_FILTER_STORAGE_KEY } from '../ducks/map-layer-filter';
import { setVirtualDate } from '../ducks/timeslider';

import createCameraHistory from '../AtlasTools/utils/createCameraHistory';
import createToolContext from '../AtlasTools/utils/createToolContext';
import { createAnimatedMapMock } from './mocks';
import rootReducer from '../reducers';

const REPLACE_STATE = 'TEST.REPLACE_STATE';

export const ATLAS_JUMP_PADDING = { bottom: 12, left: 400, right: 90, top: 12 };

const toLocation = (to, state) => ({
  hash: '',
  key: uniqueId('location-'),
  search: '',
  ...(typeof to === 'string' ? { pathname: to } : to),
  state: state ?? null,
});

export const createAtlasToolsStore = (initialState) => {
  let actions = [];

  const baseState = rootReducer(undefined, { type: '@@INIT' });
  const reducer = (state, action) => action.type === REPLACE_STATE ? action.payload : rootReducer(state, action);
  const recordActions = () => (next) => (action) => {
    if (action?.type && action.type !== REPLACE_STATE) actions.push(action);

    return next(action);
  };
  const store = createStore(
    reducer,
    {
      data: { ...baseState.data, ...initialState.data },
      view: { ...baseState.view, ...initialState.view },
    },
    applyMiddleware(thunk, promiseMiddleware, recordActions)
  );

  return {
    ...store,
    clearActions: () => {
      actions = [];
    },
    getActions: () => actions,
    replaceState: (state) => store.dispatch({ payload: state, type: REPLACE_STATE }),
  };
};

export const mountTimeSliderMock = (store) => {
  let renderedState = null;

  return store.subscribe(() => {
    const timeSliderState = store.getState().view.timeSliderState;
    const dateRange = store.getState().data.eventFilter.filter.date_range;
    const isReset = timeSliderState.active && (!renderedState?.active
      || renderedState.lower !== dateRange.lower
      || renderedState.upper !== dateRange.upper);

    renderedState = { active: timeSliderState.active, lower: dateRange.lower, upper: dateRange.upper };
    if (isReset) setTimeout(() => store.dispatch(setVirtualDate(dateRange.upper ?? new Date().toISOString())));
  });
};

export const createAtlasToolsEnvironment = (overrides = {}) => {
  const location = overrides.location ?? toLocation('/');
  const environment = {
    canReadPatrols: true,
    history: { entries: [location], index: 0 },
    isMediumLayoutOrLarger: true,
    isNavigationBlocked: false,
    location,
    map: createAnimatedMapMock(),
    navigationData: null,
    ...overrides,
  };

  const renderLocation = () => setTimeout(() => {
    environment.location = environment.history.entries[environment.history.index];
  });

  environment.routerNavigate = jest.fn((to, options = {}) => {
    const history = environment.history;
    const location = toLocation(to, options.state);

    if (options.replace) {
      history.entries[history.index] = location;
    } else {
      history.entries = [...history.entries.slice(0, history.index + 1), location];
      history.index += 1;
    }
    renderLocation();
  });

  environment.readHistoryEntry = () => environment.history.entries[environment.history.index];

  environment.goBack = () => {
    environment.history.index -= 1;
    renderLocation();
  };

  environment.navigate = jest.fn((path, options, navigationData) => {
    if (!environment.isNavigationBlocked) {
      environment.navigationData = navigationData ?? null;
      environment.routerNavigate(path, options);
    }
  });

  environment.setNavigationData = jest.fn((navigationData) => {
    environment.navigationData = navigationData;
  });

  environment.jumpToLocation = jest.fn((coordinates, zoom = 15, jumpOptions = {}) => {
    const map = environment.map;
    const options = omit(jumpOptions, 'bottomInsetPixels');
    const padding = {
      ...ATLAS_JUMP_PADDING,
      bottom: ATLAS_JUMP_PADDING.bottom + (jumpOptions.bottomInsetPixels ?? 0),
    };

    if (Array.isArray(coordinates[0]) && coordinates.length > 1) {
      const longitudes = coordinates.map((coordinate) => coordinate[0]);
      const latitudes = coordinates.map((coordinate) => coordinate[1]);
      const bounds = [
        [Math.min(...longitudes), Math.min(...latitudes)],
        [Math.max(...longitudes), Math.max(...latitudes)],
      ];

      map.fitBounds(bounds, { linear: true, padding, speed: 200, ...options });
    } else if (options.isFlight) {
      map.flyTo({ center: coordinates, padding, zoom, ...omit(options, 'isFlight') });
    } else {
      map.easeTo({ center: coordinates, padding, speed: 200, zoom, ...options });
    }
  });

  environment.cameraHistory = createCameraHistory(() => environment);

  return environment;
};

export const createToolContextMock = (initialState, { batch = 'reply-1', environment: overrides, signal } = {}) => {
  const store = createAtlasToolsStore(initialState);
  const environment = createAtlasToolsEnvironment(overrides);

  const context = createToolContext({
    batch,
    cameraHistory: environment.cameraHistory,
    getEnvironment: () => environment,
    name: 'a-tool',
    signal: signal ?? new AbortController().signal,
    store,
  });

  return { context, environment, setState: store.replaceState, store };
};

export const ATLAS_SUBJECT_ID = '6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f';
export const ATLAS_OTHER_SUBJECT_ID = '7a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

export const createAtlasSubject = (overrides = {}) => ({
  id: ATLAS_SUBJECT_ID,
  last_position: {
    geometry: { coordinates: [36.8, -1.3], type: 'Point' },
    properties: { id: ATLAS_SUBJECT_ID, title: 'Elephant 1' },
    type: 'Feature',
  },
  name: 'Elephant 1',
  subject_subtype: 'elephant',
  subject_type: 'wildlife',
  tracks_available: true,
  ...overrides,
});

export const createAtlasTrack = (positions, fetchedDateRange) => ({
  fetchedDateRange,
  points: { features: [], type: 'FeatureCollection' },
  track: {
    features: [{
      geometry: { coordinates: positions.map((position) => position.coordinates), type: 'LineString' },
      properties: { coordinateProperties: { times: positions.map((position) => position.time) } },
      type: 'Feature',
    }],
    type: 'FeatureCollection',
  },
});

export const createAtlasToolsState = ({ data = {}, view = {} } = {}) => ({
  data: {
    analyzerFeatures: { data: [] },
    eventFilter: { filter: { date_range: { lower: '2026-11-01T00:00:00.000Z', upper: null } } },
    eventStore: {},
    featureSets: { data: [] },
    patrolFilter: { filter: { date_range: { lower: '2026-11-01T00:00:00.000Z', upper: null } } },
    patrolStore: {},
    subjectGroups: [],
    subjectStore: {},
    tracks: {},
    ...data,
  },
  view: {
    heatmapSubjectIDs: [],
    mapFeatureHighlightIDs: [],
    patrolTrackState: { pinned: [], visible: [] },
    popup: null,
    sideBar: { isNavigationMenuExpanded: false, showSideBar: true },
    subjectTrackState: { pinned: [], visible: [] },
    systemConfig: {
      analyzers_enabled: true,
      events_enabled: true,
      patrol_enabled: true,
      previewFeatures: {},
      spatial_features_enabled: true,
      subjects_enabled: true,
    },
    timeSliderState: { active: false, virtualDate: null },
    trackSettings: { length: 21, origin: 'CUSTOM_LENGTH', sessionLengthAndOrigin: null },
    userPreferences: {},
    ...view,
  },
});

export const setMapLayersRestoredOnReload = (restore) => window.localStorage.setItem(
  `er-web-restorable:${MAP_LAYER_FILTER_STORAGE_KEY}`,
  JSON.stringify({ restore })
);

export const readMapView = (map) => ({ center: [map.getCenter().lng, map.getCenter().lat], zoom: map.getZoom() });
