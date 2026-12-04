import axios, { CancelToken, isCancel } from 'axios';
import { createTransform } from 'redux-persist';
import isEqual from 'react-fast-compare';

import {
  addSocketStatusUpdateToTrack,
  convertTrackFeatureCollectionToPoints,
  fixAntimeridianCrossing,
  trackHasDataWithinTimeRange,
} from '../../utils/tracks';
import { API_URL } from '../../constants';
import { generateStorageConfig } from '../../reducers/storage-config';
import globallyResettableReducer from '../../reducers/global-resettable';
import { SET_TIME_SLIDER_ACTIVE_STATE } from '../timeslider';
import { SOCKET_SUBJECT_STATUS } from '../subjects';

export const TRACKS_API_URL = id => `${API_URL}subject/${id}/tracks/`;

// actions
export const FETCH_TRACKS_SUCCESS = 'FETCH_TRACKS_SUCCESS';
export const FETCH_TRACKS_ERROR = 'FETCH_TRACKS_ERROR';

// action creators
export const refreshTrackOnBulkObservationUpdateIfNecessary = (payload) => (dispatch, getState) => {
  const { subject_id, points } = payload;

  const { data: { tracks } } = getState();

  const subjectTrackData = tracks[subject_id];

  if (!subjectTrackData) return Promise.resolve();

  const [recentmostPoint] = points;
  const lastPoint = points[points.length - 1];

  const recentMostTime = new Date(recentmostPoint.time);
  const earliestTime = new Date(lastPoint.time);

  if (!trackHasDataWithinTimeRange(subjectTrackData, earliestTime, recentMostTime)) {
    return Promise.resolve();
  }

  return dispatch(fetchTracks({ since: subjectTrackData?.fetchedDateRange?.since }, undefined, subject_id));
};

export const fetchTracks = (dateParams, cancelToken = CancelToken.source(), ...ids) => {
  return async (dispatch) => {
    try {
      const responses = await Promise.all(ids.map(id => axios.get(TRACKS_API_URL(id), { params: dateParams, cancelToken: cancelToken.token })));

      const results = responses.reduce((accumulator, response, index) => {
        const trackFeatureCollection = fixAntimeridianCrossing(response.data.data);

        const asPoints = convertTrackFeatureCollectionToPoints(trackFeatureCollection);

        accumulator[ids[index]] = {
          track: trackFeatureCollection,
          points: asPoints,
          fetchedDateRange: dateParams,
        };

        return accumulator;
      }, {});

      dispatch(fetchTracksSuccess(results));
    } catch (error) {
      if (!isCancel(error)) {
        console.warn('error fetching tracks', error);
        dispatch(fetchTracksError(error));
      }
    }
  };
};

const fetchTracksSuccess = results => ({
  type: FETCH_TRACKS_SUCCESS,
  payload: results,
});

const fetchTracksError = error => ({
  type: FETCH_TRACKS_ERROR,
  payload: error,
});


// reducers
const INITIAL_TRACKS_STATE = {};
const tracksReducer = (state = INITIAL_TRACKS_STATE, action = {}) => {
  switch (action.type) {
  case SOCKET_SUBJECT_STATUS: {
    const { payload } = action;
    const { properties: { id } } = payload;
    const tracks = state[id];
    if (!tracks) return state;

    const [trackFeature] = tracks.track.features;

    // A track fetched with no positions has no line for a new one to join.
    if (!trackFeature?.geometry) return state;

    if (isEqual(trackFeature.geometry.coordinates[0], payload.geometry.coordinates)
     || isEqual(trackFeature.properties.coordinateProperties.times[0], payload.properties.coordinateProperties.time)) {
      return state;
    }

    return {
      ...state,
      [id]: addSocketStatusUpdateToTrack(tracks, payload),
    };

  }
  case FETCH_TRACKS_SUCCESS: {
    return {
      ...state,
      ...action.payload,
    };
  }
  default: {
    return state;
  }
  }
};

export default globallyResettableReducer(tracksReducer, INITIAL_TRACKS_STATE);


export const MAX_TRACK_LENGTH = 365;
export const TRACK_LENGTH_ORIGINS = { EVENT_FILTER: 'EVENT_FILTER', CUSTOM_LENGTH: 'CUSTOM_LENGTH' };

// Actions
export const SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH = 'SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH';
export const SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE = 'SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE';
export const SET_TRACK_SETTINGS_FOR_SESSION = 'SET_TRACK_SETTINGS_FOR_SESSION';
export const SET_TRACK_SETTINGS_LENGTH = 'SET_TRACK_SETTINGS_LENGTH';
export const SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE = 'SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE';
export const SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN = 'SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN';

// Action creators
export const setDefaultCustomTrackLength = (defaultCustomTrackLength) => ({
  payload: defaultCustomTrackLength,
  type: SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH,
});

export const setIsTimeOfDayColoringActive = (isTimeOfDayColoringActive) => ({
  payload: isTimeOfDayColoringActive,
  type: SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE,
});

export const setTimeOfDayTimeZone = (timeOfDayTimeZone) => ({
  payload: timeOfDayTimeZone,
  type: SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE,
});

export const setTrackLength = (length) => ({ payload: length, type: SET_TRACK_SETTINGS_LENGTH });

export const setTrackLengthOrigin = (origin) => ({
  payload: origin,
  type: SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN,
});

// The user's own length and origin stay stored, and come back when the time
// slider closes, on reload, or once the user sets either themselves.
export const setTrackSettingsForSession = (lengthAndOrigin) => ({
  payload: lengthAndOrigin,
  type: SET_TRACK_SETTINGS_FOR_SESSION,
});

// Reducer
export const INITIAL_TRACK_SETTINGS_STATE = {
  defaultCustomTrackLength: undefined,
  isTimeOfDayColoringActive: false,
  length: 21,
  origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
  timeOfDayTimeZone: null,
  userLengthAndOrigin: null,
};

export const trackSettingsPersistenceConfig = {
  ...generateStorageConfig('trackSettings'),
  blacklist: ['userLengthAndOrigin'],
  transforms: [createTransform(
    (value, key, trackSettings) => trackSettings.userLengthAndOrigin?.[key] ?? value,
    (value) => value,
    { whitelist: ['length', 'origin'] }
  )],
};

export const trackSettingsReducer = globallyResettableReducer((state, action) => {
  switch (action.type) {
  case SET_TRACK_SETTINGS_DEFAULT_CUSTOM_TRACK_LENGTH:
    return { ...state, defaultCustomTrackLength: action.payload };

  case SET_TRACK_SETTINGS_IS_TIME_OF_DAY_COLORING_ACTIVE:
    return { ...state, isTimeOfDayColoringActive: action.payload };

  case SET_TRACK_SETTINGS_FOR_SESSION:
    return {
      ...state,
      ...action.payload,
      userLengthAndOrigin: state.userLengthAndOrigin ?? { length: state.length, origin: state.origin },
    };

  // Matching the event filter, the length follows its range, not the user.
  case SET_TRACK_SETTINGS_LENGTH:
    return state.origin === TRACK_LENGTH_ORIGINS.EVENT_FILTER
      ? { ...state, length: action.payload }
      : { ...state, ...state.userLengthAndOrigin, length: action.payload, userLengthAndOrigin: null };

  case SET_TRACK_SETTINGS_TIME_OF_DAY_TIME_ZONE:
    return { ...state, timeOfDayTimeZone: action.payload };

  case SET_TRACK_SETTINGS_TRACK_LENGTH_ORIGIN:
    return { ...state, ...state.userLengthAndOrigin, origin: action.payload, userLengthAndOrigin: null };

  case SET_TIME_SLIDER_ACTIVE_STATE:
    return action.payload || !state.userLengthAndOrigin
      ? state
      : { ...state, ...state.userLengthAndOrigin, userLengthAndOrigin: null };

  default:
    return state;
  }
}, INITIAL_TRACK_SETTINGS_STATE);
