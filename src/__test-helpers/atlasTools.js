import { createAnimatedMapMock } from './mocks';
import createToolContext from '../AtlasTools/utils/createToolContext';
import { mockStore } from './MockStore';

// A tool context over a mock store whose state a test can replace, and an
// environment whose navigate opens the path at once.
export const createToolContextMock = (initialState, { environment: environmentOverrides = {}, signal } = {}) => {
  const storeState = { current: initialState };
  const store = mockStore(() => storeState.current);
  const environment = {
    canReadPatrols: true,
    isMediumLayoutOrLarger: true,
    isNavigationBlocked: false,
    jumpToLocation: jest.fn(),
    location: { pathname: '/', state: null },
    map: createAnimatedMapMock(),
    navigate: jest.fn((path) => {
      environment.location = { pathname: path, state: null };
    }),
    ...environmentOverrides,
  };
  const cameraHistory = {
    begin: jest.fn(() => ({ batch: 'reply-1' })),
    move: jest.fn(async (session, performMove) => performMove()),
  };

  const context = createToolContext({
    batch: 'reply-1',
    cameraHistory,
    getEnvironment: () => environment,
    name: 'a-tool',
    signal: signal ?? new AbortController().signal,
    store,
  });

  const setState = (nextState) => {
    storeState.current = nextState;
    store.dispatch({ type: 'TEST.STATE_CHANGED' });
  };

  return { cameraHistory, context, environment, setState, store };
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

// A track fetched for the given window, its positions given newest first.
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
    featureFlagOverrides: {},
    heatmapSubjectIDs: [],
    mapFeatureHighlightIDs: [],
    patrolTrackState: { pinned: [], visible: [] },
    popup: null,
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
    trackSettings: { length: 21, origin: 'CUSTOM_LENGTH', originBeforeTimeSlider: null },
    userPreferences: {},
    ...view,
  },
});
