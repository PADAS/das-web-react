import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../constants';
import globallyResettableReducer from '../../reducers/global-resettable';

// Actions
export const SET_GROUPED = 'SUBJECT_LIST_FILTER.SET_GROUPED';
export const SET_SORT_BY = 'SUBJECT_LIST_FILTER.SET_SORT_BY';
export const SET_SORT_DIRECTION = 'SUBJECT_LIST_FILTER.SET_SORT_DIRECTION';
export const SET_TEXT = 'SUBJECT_LIST_FILTER.SET_TEXT';

// Action creators
export const setSubjectListGrouped = (grouped) => ({ payload: grouped, type: SET_GROUPED });

export const setSubjectListSortBy = (sortBy) => ({ payload: sortBy, type: SET_SORT_BY });

export const setSubjectListSortDirection = (sortDirection) => ({ payload: sortDirection, type: SET_SORT_DIRECTION });

export const setSubjectListText = (text) => ({ payload: text, type: SET_TEXT });

// Reducer
export const INITIAL_STATE = {
  grouped: true,
  sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
  sortDirection: SORT_DIRECTION.down,
  text: '',
};

const subjectListFilterReducer = (state, { payload, type }) => {
  switch (type) {
  case SET_GROUPED:
    return { ...state, grouped: payload };

  case SET_SORT_BY:
    return { ...state, sortBy: payload };

  case SET_SORT_DIRECTION:
    return { ...state, sortDirection: payload };

  case SET_TEXT:
    return { ...state, text: payload };

  default:
    return state;
  }
};

export default globallyResettableReducer(subjectListFilterReducer, INITIAL_STATE);
