import axios from 'axios';

import { API_URL, API_V2_URL } from '../constants';

import globallyResettableReducer from '../reducers/global-resettable';

// Actions
export const FEATURE_API_URL = `${API_V2_URL}feature/`;
export const FEATURESET_API_URL = `${API_URL}featureset/`;

export const FEATURE_REQUEST_TIMEOUT_MS = 30_000;

export const FETCH_FEATURE_ERROR = 'FEATURES.FETCH_FEATURE_ERROR';
export const FETCH_FEATURE_START = 'FEATURES.FETCH_FEATURE_START';
export const FETCH_FEATURE_SUCCESS = 'FEATURES.FETCH_FEATURE_SUCCESS';
export const FETCH_FEATURESETS_ERROR = 'FEATURES.FETCH_FEATURESETS_ERROR';
export const FETCH_FEATURESETS_SUCCESS = 'FEATURES.FETCH_FEATURESETS_SUCCESS';

let lastFeatureRequestId = 0;

// Action creators
export const fetchFeature = (featureId) => async (dispatch, getState) => {
  if (!getState().data.featureStore[featureId]?.isLoading) {
    lastFeatureRequestId += 1;

    const requestId = lastFeatureRequestId;
    // A sign-out reset drops the entry, so a response arriving after it is ignored.
    const isRequestCurrent = () => getState().data.featureStore[featureId]?.requestId === requestId;

    dispatch({ payload: { featureId, requestId }, type: FETCH_FEATURE_START });

    try {
      const response = await axios.get(`${FEATURE_API_URL}${featureId}/`, {
        params: { include_geometry: false },
        timeout: FEATURE_REQUEST_TIMEOUT_MS,
      });

      if (isRequestCurrent()) {
        dispatch({
          payload: { attributes: response.data.data.features[0].properties.attributes, featureId },
          type: FETCH_FEATURE_SUCCESS,
        });
      }
    } catch (error) {
      console.warn('Error fetching the spatial feature', error);

      if (isRequestCurrent()) {
        dispatch({ payload: { featureId }, type: FETCH_FEATURE_ERROR });
      }
    }
  }
};

export const fetchFeaturesets = () => async (dispatch) => {
  try {
    const { data } = await axios.get(FEATURESET_API_URL, { params: { summarize_features: true } });

    const { features } = data;

    const nonEmptySets = features.filter(featureset => !!featureset.types.length);

    dispatch({
      type: FETCH_FEATURESETS_SUCCESS,
      payload: nonEmptySets,
    });
  } catch (error) {
    console.warn('Error fetching the featuresets', error);

    dispatch({ payload: error, type: FETCH_FEATURESETS_ERROR });
  }
};

// Reducer
export const INITIAL_FEATURE_SETS_STATE = { data: [] };

export const featureSetsReducer = globallyResettableReducer((state, action) => {
  switch (action.type) {
  case FETCH_FEATURESETS_SUCCESS:
    return { data: action.payload };

  default:
    return state;
  }
}, INITIAL_FEATURE_SETS_STATE);

export const INITIAL_FEATURE_SETS_STATUS_STATE = { error: null, isLoaded: false };

export const featureSetsStatusReducer = globallyResettableReducer((state, action) => {
  switch (action.type) {
  case FETCH_FEATURESETS_ERROR:
    return { error: action.payload, isLoaded: true };

  case FETCH_FEATURESETS_SUCCESS:
    return { error: null, isLoaded: true };

  default:
    return state;
  }
}, INITIAL_FEATURE_SETS_STATUS_STATE);

export const INITIAL_FEATURE_STORE_STATE = {};

export const featureStoreReducer = globallyResettableReducer((state, action) => {
  switch (action.type) {
  case FETCH_FEATURE_ERROR:
    return {
      ...state,
      [action.payload.featureId]: { attributes: state[action.payload.featureId]?.attributes, hasError: true },
    };

  case FETCH_FEATURE_START:
    return {
      ...state,
      [action.payload.featureId]: {
        ...state[action.payload.featureId],
        hasError: false,
        isLoading: true,
        requestId: action.payload.requestId,
      },
    };

  case FETCH_FEATURE_SUCCESS:
    return { ...state, [action.payload.featureId]: { attributes: action.payload.attributes } };

  default:
    return state;
  }
}, INITIAL_FEATURE_STORE_STATE);
