import axios from 'axios';

import { API_URL } from '../../constants';
import globallyResettableReducer from '../../reducers/global-resettable';

export const SUBJECT_SUBTYPE_SCHEMA_API_URL = (subjectSubtypeValue) =>
  `${API_URL}subjectsubtypes/${encodeURIComponent(subjectSubtypeValue)}/schema/`;

const SCHEMA_REQUEST_PARAMS = { pre_render: true, s_format: 'enum' };

// Actions
export const FETCH_SUBJECT_SUBTYPE_SCHEMA = 'SUBJECT_SUBTYPE_SCHEMAS.FETCH_SUBJECT_SUBTYPE_SCHEMA';
export const FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE = 'SUBJECT_SUBTYPE_SCHEMAS.FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE';
export const FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS = 'SUBJECT_SUBTYPE_SCHEMAS.FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS';

// Action creators
export const fetchSubjectSubtypeSchema = (subjectSubtypeValue) => async (dispatch) => {
  dispatch({ payload: { subjectSubtypeValue }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA });

  try {
    const response = await axios.get(
      SUBJECT_SUBTYPE_SCHEMA_API_URL(subjectSubtypeValue),
      { params: SCHEMA_REQUEST_PARAMS }
    );

    dispatch({
      payload: { schema: response.data, subjectSubtypeValue },
      type: FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS,
    });
  } catch (error) {
    console.warn('error fetching the subject subtype schema', error);

    dispatch({ payload: { error, subjectSubtypeValue }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE });
  }
};

// Reducer
export const INITIAL_STATE = {};

const subjectSubtypeSchemasReducer = (state, { payload, type }) => {
  switch (type) {
  case FETCH_SUBJECT_SUBTYPE_SCHEMA:
    return { ...state, [payload.subjectSubtypeValue]: { ...state[payload.subjectSubtypeValue], isLoading: true } };

  case FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE:
    return { ...state, [payload.subjectSubtypeValue]: { error: payload.error, isLoading: false } };

  case FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS:
    return { ...state, [payload.subjectSubtypeValue]: { isLoading: false, schema: payload.schema } };

  default:
    return state;
  }
};

export default globallyResettableReducer(subjectSubtypeSchemasReducer, INITIAL_STATE);
