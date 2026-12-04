import axios from 'axios';

import { API_URL } from '../../constants';
import globallyResettableReducer from '../../reducers/global-resettable';

export const SUBJECT_TYPES_API_URL = `${API_URL}subjecttypes/`;

// Actions
export const FETCH_SUBJECT_TYPES_FAILURE = 'SUBJECT_TYPES.FETCH_SUBJECT_TYPES_FAILURE';
export const FETCH_SUBJECT_TYPES_SUCCESS = 'SUBJECT_TYPES.FETCH_SUBJECT_TYPES_SUCCESS';

// Action creators
export const fetchSubjectTypes = () => async (dispatch) => {
  try {
    const response = await axios.get(SUBJECT_TYPES_API_URL, { params: { include_subtypes: true } });

    dispatch({ payload: response.data.data, type: FETCH_SUBJECT_TYPES_SUCCESS });
  } catch (error) {
    console.warn('error fetching the subject types', error);

    dispatch({ payload: error, type: FETCH_SUBJECT_TYPES_FAILURE });
  }
};

// Reducer
export const INITIAL_STATE = { error: null, isLoaded: false, types: [] };

const subjectTypesReducer = (state, { payload, type }) => {
  switch (type) {
  case FETCH_SUBJECT_TYPES_FAILURE:
    return { ...state, error: payload, isLoaded: true };

  case FETCH_SUBJECT_TYPES_SUCCESS:
    return { error: null, isLoaded: true, types: payload };

  default:
    return state;
  }
};

export default globallyResettableReducer(subjectTypesReducer, INITIAL_STATE);
