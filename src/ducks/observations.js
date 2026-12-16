import axios, { isCancel } from 'axios';

import { API_URL, SORT_DIRECTION } from '../constants';
import globallyResettableReducer from '../reducers/global-resettable';

const { get } = axios;

export const OBSERVATIONS_API_URL = `${API_URL}observations`;
export const SOURCE_PROVIDERS_API_URL = `${API_URL}sourceproviders/`;
export const SOURCE_PROVIDERS_PAGE_SIZE = 4000;
export const SUBJECT_OBSERVATIONS_PAGE_SIZE = 25;

const EMPTY_SOURCE_PROVIDERS = [];
const FORBIDDEN_STATUS = 403;

const FETCH_OBSERVATIONS_FOR_SUBJECT_SUCCESS = 'FETCH_OBSERVATIONS_FOR_SUBJECT_SUCCESS';
export const FETCH_SOURCE_PROVIDERS_SUCCESS = 'OBSERVATIONS.FETCH_SOURCE_PROVIDERS_SUCCESS';

export const fetchObservationsForSubject = (params = {}, { signal } = {}) =>
  dispatch =>
    get(OBSERVATIONS_API_URL, { params, signal })
      .then(({  data: { data } }) => {
        dispatch({
          type: FETCH_OBSERVATIONS_FOR_SUBJECT_SUCCESS,
          payload: data,
        });
        return data;
      }
      );

export const fetchSourceProviders = ({ signal } = {}) => async (dispatch) => {
  try {
    const response = await axios.get(SOURCE_PROVIDERS_API_URL, {
      params: { page_size: SOURCE_PROVIDERS_PAGE_SIZE },
      signal,
    });

    dispatch({ payload: response.data.data.results, type: FETCH_SOURCE_PROVIDERS_SUCCESS });
  } catch (error) {
    // A user who may not view providers reads none, and isn't asked again.
    if (error.response?.status === FORBIDDEN_STATUS) {
      dispatch({ payload: EMPTY_SOURCE_PROVIDERS, type: FETCH_SOURCE_PROVIDERS_SUCCESS });
    } else {
      if (!isCancel(error)) {
        console.warn('error fetching the source providers', error);
      }

      throw error;
    }
  }
};

export const fetchSubjectObservationsPage = (
  subjectId,
  { page, signal, since, sortDirection, until }
) => async () => {
  try {
    const response = await axios.get(OBSERVATIONS_API_URL, {
      params: {
        // A reading without a position still describes the subject.
        include_empty_location: true,
        page,
        page_size: SUBJECT_OBSERVATIONS_PAGE_SIZE,
        since: since ?? undefined,
        sort_by: sortDirection === SORT_DIRECTION.up ? 'recorded_at' : '-recorded_at',
        subject_id: subjectId,
        until: until ?? undefined,
      },
      signal,
    });

    return response.data.data;
  } catch (error) {
    if (!isCancel(error)) {
      console.warn('error fetching the observations of a subject', error);
    }

    throw error;
  }
};

const INITIAL_OBSERVATIONS_STATE = [];

const observationsReducer = (state = INITIAL_OBSERVATIONS_STATE, action = {}) => {
  if (action.type === FETCH_OBSERVATIONS_FOR_SUBJECT_SUCCESS) {
    return action.payload;
  }
  return state;
};

export const INITIAL_SOURCE_PROVIDERS_STATE = null;

export const sourceProvidersReducer = globallyResettableReducer((state, { payload, type }) => {
  switch (type) {
  case FETCH_SOURCE_PROVIDERS_SUCCESS:
    return payload;

  default:
    return state;
  }
}, INITIAL_SOURCE_PROVIDERS_STATE);

export default observationsReducer;
