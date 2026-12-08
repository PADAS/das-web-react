import omit from 'lodash/omit';
import uniq from 'lodash/uniq';

import { DEFAULT_SHOW_NAMES_IN_MAP_CONFIG, LAYER_IDS } from '../../constants';
import globallyResettableReducer from '../../reducers/global-resettable';

// Actions
const UPDATE_HEATMAP_CONFIG = 'UPDATE_HEATMAP_CONFIG';

const OPEN_MAP_FEATURE_TYPES = 'OPEN_MAP_FEATURE_TYPES';
const CLOSE_MAP_FEATURE_TYPES = 'CLOSE_MAP_FEATURE_TYPES';

const SHOW_INACTIVE_RADIOS = 'SHOW_INACTIVE_RADIOS';

const SET_MAP_LOCK_STATE = 'SET_MAP_LOCK_STATE';
const DISPLAY_SUBJECT_NAMES = 'DISPLAY_SUBJECT_NAMES';
const TOGGLE_DISPLAY_USER_LOCATION = 'TOGGLE_DISPLAY_USER_LOCATION';
const TOGGLE_TRACK_TIMEPOINTS = 'TOGGLE_TRACK_TIMEPOINTS';

const UPDATE_SUBJECT_HEATMAP_STATE = 'UPDATE_SUBJECT_HEATMAP_STATE';
export const UPDATE_SUBJECT_TRACK_STATE = 'UPDATE_SUBJECT_TRACK_STATE';

const SET_REPORT_HEATMAP_VISIBILITY = 'SET_REPORT_HEATMAP_VISIBILITY';

const SET_MAP_LOCATION_SELECTION_EVENT = 'SET_MAP_LOCATION_SELECTION_EVENT';
const SET_MAP_LOCATION_SELECTION_PATROL = 'SET_MAP_LOCATION_SELECTION_PATROL';
const SET_IS_PICKING_LOCATION = 'SET_IS_PICKING_LOCATION';

const SET_PRINT_TITLE = 'SET_PRINT_TITLE';

const SET_BOUNCE_EVENT_ID = 'SET_BOUNCE_EVENT_ID';

const SET_MAP_DATA_ZOOM_SIMPLIFICATION = 'SET_MAP_DATA_ZOOM_SIMPLIFICATION';


export const SET_MAP_CLUSTER_DATA = 'MAP_UI.SET_MAP_CLUSTER_DATA';
export const SET_SHOW_MAP_CLUSTER_POLYGONS = 'MAP_UI.SET_SHOW_MAP_CLUSTER_POLYGONS';

// Action creators
export const setReportHeatmapVisibility = (show) => ({
  type: SET_REPORT_HEATMAP_VISIBILITY,
  payload: show,
});

export const updateHeatmapConfig = (config) => ({
  type: UPDATE_HEATMAP_CONFIG,
  payload: config,
});

export const openMapFeatureType = (...mapFeatureTypes) => ({
  type: OPEN_MAP_FEATURE_TYPES,
  payload: mapFeatureTypes,
});

export const closeMapFeatureType = (...mapFeatureTypes) => ({
  type: CLOSE_MAP_FEATURE_TYPES,
  payload: mapFeatureTypes,
});

export const addHeatmapSubjects = (...subjectIDs) => (dispatch, getState) => {
  const { view: { heatmapSubjectIDs } } = getState();
  return dispatch(updateHeatmapSubjects(uniq([...subjectIDs, ...heatmapSubjectIDs])));
};

export const removeHeatmapSubjects = (...subjectIDs) => (dispatch, getState) => {
  const { view: { heatmapSubjectIDs } } = getState();
  return dispatch(updateHeatmapSubjects(heatmapSubjectIDs.filter(id => !subjectIDs.includes(id))));
};

export const updateHeatmapSubjects = (update) => ({
  type: UPDATE_SUBJECT_HEATMAP_STATE,
  payload: update,
});

export const toggleMapLockState = () => ({
  type: SET_MAP_LOCK_STATE,
});

export const toggleMapDataSimplificationOnZoom = () => ({
  type: SET_MAP_DATA_ZOOM_SIMPLIFICATION,
});

export const toggleMapNamesState = (enabledLayers) => (dispatch) => {
  return dispatch({
    type: DISPLAY_SUBJECT_NAMES,
    payload: enabledLayers,
  });
};

export const toggleDisplayUserLocation = () => ({
  type: TOGGLE_DISPLAY_USER_LOCATION,
});

export const toggleTrackTimepointState = () => ({
  type: TOGGLE_TRACK_TIMEPOINTS,
});

export const toggleShowInactiveRadioState = () => ({
  type: SHOW_INACTIVE_RADIOS,
});

export const toggleTrackState = (id) => (dispatch, getState) => {
  const { view: { subjectTrackState: { pinned, visible } } } = getState();
  if (pinned.includes(id)) {
    return dispatch(updateTrackState({
      pinned: pinned.filter(item => item !== id),
      visible: visible.filter(item => item !== id),
    }));
  }
  if (visible.includes(id)) {
    return dispatch(updateTrackState({
      pinned: [...pinned, id],
      visible: visible.filter(item => item !== id),
    }));
  }
  return dispatch(updateTrackState({
    visible: [...visible, id],
  }));

};

export const pinSubjectTracks = (...subjectIDs) => (dispatch, getState) => {
  const { view: { subjectTrackState: { pinned, visible } } } = getState();

  return dispatch(updateTrackState({
    pinned: uniq([...subjectIDs, ...pinned]),
    visible: visible.filter(id => !subjectIDs.includes(id)),
  }));
};

export const unpinSubjectTracks = (...subjectIDs) => (dispatch, getState) => {
  const { view: { subjectTrackState: { pinned, visible } } } = getState();

  return dispatch(updateTrackState({
    pinned: pinned.filter(id => !subjectIDs.includes(id)),
    ...{ visible },
  }));
};

export const showSubjectTracks = (...subjectIDs) => (dispatch, getState) => {
  const { view: { subjectTrackState: { pinned, visible } } } = getState();

  // A pinned track is already shown, so showing it must not unpin it.
  return dispatch(updateTrackState({
    visible: uniq([...subjectIDs.filter((subjectId) => !pinned.includes(subjectId)), ...visible]),
    pinned,
  }));
};

export const hideSubjectTracks = (...subjectIDs) => (dispatch, getState) => {
  const { view: { subjectTrackState: { pinned, visible } } } = getState();

  return dispatch(updateTrackState({
    visible: visible.filter(id => !subjectIDs.includes(id)),
    pinned: pinned.filter(id => !subjectIDs.includes(id)),
  }));
};

export const MAP_LOCATION_SELECTION_MODES = { EVENT_GEOMETRY: 'eventGeometry', DEFAULT: 'default' };

export const setMapLocationSelectionEvent = (event) => ({
  type: SET_MAP_LOCATION_SELECTION_EVENT,
  payload: { event },
});

export const setMapLocationSelectionPatrol = (patrol) => ({
  type: SET_MAP_LOCATION_SELECTION_PATROL,
  payload: { patrol },
});

export const setIsPickingLocation = (isPickingLocation, mode = MAP_LOCATION_SELECTION_MODES.DEFAULT) => ({
  type: SET_IS_PICKING_LOCATION,
  payload: { isPickingLocation, mode },
});

export const updateTrackState = (update) => ({
  type: UPDATE_SUBJECT_TRACK_STATE,
  payload: update,
});

export const setPrintTitle = (title) => ({
  type: SET_PRINT_TITLE,
  payload: title,
});

export const setBounceEventIDs = (eventId) => ({
  type: SET_BOUNCE_EVENT_ID,
  payload: eventId,
});

export const setMapClusterData = (mapClusterData) => ({
  type: SET_MAP_CLUSTER_DATA,
  payload: mapClusterData,
});

export const setShowMapClusterPolygons = (showMapClusterPolygons) => ({
  type: SET_SHOW_MAP_CLUSTER_POLYGONS,
  payload: showMapClusterPolygons,
});

// Reducers

const INITIAL_PRINT_TITLE_STATE = '';
export const printTitleReducer = (state = INITIAL_PRINT_TITLE_STATE, action) => {
  const { type, payload } = action;
  if (type === SET_PRINT_TITLE) return payload;
  return state;
};

export const bounceEventReducer = (state = '', action) => {
  const { type, payload } = action;
  if (type === SET_BOUNCE_EVENT_ID) return payload;
  return state;
};

const INITIAL_REPORT_HEATMAP_STATE = false;
export const reportHeatmapStateReducer = globallyResettableReducer((state, action) => {
  const { type, payload } = action;
  if (type === SET_REPORT_HEATMAP_VISIBILITY) return payload;
  return state;
}, INITIAL_REPORT_HEATMAP_STATE);

const INITIAL_HEATMAP_STYLE_STATE = {
  radiusInMeters: 500,
  intensity: 0.2,
};

export const heatmapStyleConfigReducer = (state = INITIAL_HEATMAP_STYLE_STATE, action) => {
  const { type, payload } = action;
  if (type === UPDATE_HEATMAP_CONFIG) return { ...state, ...payload };
  return state;
};

export const heatmapSubjectIDsReducer = globallyResettableReducer((state, action) => {
  const { type, payload } = action;
  if (type === UPDATE_SUBJECT_HEATMAP_STATE) return payload;
  return state;
}, []);

export const openMapFeatureTypesReducer = globallyResettableReducer((state, action) => {
  const { type, payload } = action;
  if (type === OPEN_MAP_FEATURE_TYPES) return uniq([...payload, ...state]);
  if (type === CLOSE_MAP_FEATURE_TYPES) return state.filter(item => !payload.includes(item));
  return state;
}, []);

export const mapLockStateReducer = (state = false, action) => {
  const { type } = action;
  if (type === SET_MAP_LOCK_STATE) return !state;
  return state;
};

export const mapDataZoomSimplificationReducer = (state = { enabled: false }, action) => {
  const { type } = action;
  if (type === SET_MAP_DATA_ZOOM_SIMPLIFICATION) return { enabled: !state.enabled };
  return state;
};


// Saved before features had names, so features follow when every other name was on.
export const mapLabelPreferencesMigrations = {
  0: (state) => {
    if (state && !state[LAYER_IDS.SPATIAL_FEATURE_LABELS]) {
      const savedMarkerNames = Object.values(omit(state, '_persist'));

      return {
        ...state,
        [LAYER_IDS.SPATIAL_FEATURE_LABELS]: {
          ...DEFAULT_SHOW_NAMES_IN_MAP_CONFIG[LAYER_IDS.SPATIAL_FEATURE_LABELS],
          enabled: !!savedMarkerNames.length && savedMarkerNames.every((markerNames) => markerNames.enabled),
        },
      };
    }

    return state;
  },
};

export const displayMapNamesReducer = (state = DEFAULT_SHOW_NAMES_IN_MAP_CONFIG, action) => {
  const { type, payload } = action;
  if (type === DISPLAY_SUBJECT_NAMES) {
    return payload;
  }
  return state;
};

export const INITIAL_TRACK_STATE = {
  visible: [],
  pinned: [],
};

export const subjectTrackReducer = globallyResettableReducer((state, action) => {
  const { type, payload } = action;
  if (type === UPDATE_SUBJECT_TRACK_STATE) return { ...state, ...payload };
  return state;
}, INITIAL_TRACK_STATE);

const INITIAL_MAP_LOCATION_SELECTION_STATE = {
  event: null,
  isPickingLocation: false,
  mode: MAP_LOCATION_SELECTION_MODES.DEFAULT,
};

export const mapLocationSelectionReducer = (state = INITIAL_MAP_LOCATION_SELECTION_STATE, action) => {
  switch (action.type) {
  case SET_MAP_LOCATION_SELECTION_EVENT:
    return { ...state, event: action.payload.event, patrol: null };

  case SET_MAP_LOCATION_SELECTION_PATROL:
    return { ...state, event: null, patrol: action.payload.patrol };

  case SET_IS_PICKING_LOCATION:
    return {
      ...state,
      isPickingLocation: action.payload.isPickingLocation,
      mode: action.payload.mode,
    };

  default:
    return state;
  }
};

export const displayUserLocationReducer = (state = true, action) => {
  const { type } = action;
  if (type === TOGGLE_DISPLAY_USER_LOCATION) {
    return !state;
  }
  return state;
};

export const displayTrackTimepointsReducer = (state = true, action) => {
  const { type } = action;
  if (type === TOGGLE_TRACK_TIMEPOINTS) {
    return !state;
  }
  return state;
};

export const displayInactiveRadiosReducer = (state = true, action) => {
  const { type } = action;
  if (type === SHOW_INACTIVE_RADIOS) {
    return !state;
  }
  return state;
};


export const mapClusterConfigMigrations = {
  0: (state) => ({
    data: {
      events: state.reports,
      subjects: state.subjects,
    },
    showPolygons: true,
  }),
};

export const INITIAL_MAP_CLUSTER_STATE = {
  data: {
    events: true,
    subjects: true,
  },
  showPolygons: true,
};

export const mapClusterConfigReducer = (state = INITIAL_MAP_CLUSTER_STATE, action) => {
  switch (action.type) {
  case SET_MAP_CLUSTER_DATA:
    return { ...state, data: { ...state.data, ...action.payload } };

  case SET_SHOW_MAP_CLUSTER_POLYGONS:
    return { ...state, showPolygons: action.payload };

  default:
    return state;
  }
};
