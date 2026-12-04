import isEqual from 'react-fast-compare';

import { endOfToday, generateDaysAgoDate } from '../../utils/datetime';
import { filterDateRangeReducer, withDefaultDateRangePersistence } from '../global-date-range';
import { REACT_APP_DEFAULT_PATROL_FILTER_FROM_DAYS } from '../../constants';
import { generateOptionalStorageConfig } from '../../reducers/storage-config';

import globallyResettableReducer from '../../reducers/global-resettable';

const defaultDateRange = {
  lower: generateDaysAgoDate(REACT_APP_DEFAULT_PATROL_FILTER_FROM_DAYS).toISOString(),
  upper: endOfToday().toISOString(),
};

export const INITIAL_FILTER_STATE = {
  filter: {
    date_range: defaultDateRange,
    patrols_overlap_daterange: true,
    patrol_type: [],
    text: '',
    tracked_by: [],
  },
  status: [],
};

export const PATROL_FILTER_STORAGE_KEY = 'patrolFilter';

export const patrolFilterMigrations = {
  // Requests at the default range used to send overlap whatever mode was stored,
  // so only there does the stored mode differ from the one in effect.
  0: (state) => isEqual(state.filter?.date_range, INITIAL_FILTER_STATE.filter.date_range)
    ? { ...state, filter: { ...state.filter, patrols_overlap_daterange: true } }
    : state,
};

export const persistenceConfig = withDefaultDateRangePersistence(
  generateOptionalStorageConfig(PATROL_FILTER_STORAGE_KEY, INITIAL_FILTER_STATE, 0, patrolFilterMigrations),
  INITIAL_FILTER_STATE
);

// ACTIONS
export const UPDATE_PATROL_FILTER = 'UPDATE_PATROL_FILTER';

// ACTION CREATORS
export const updatePatrolFilter = (update) => (dispatch) => {
  dispatch({ type: UPDATE_PATROL_FILTER, payload: update });
};

// A restored custom range stays; only one still at the default moves with it.
export const setDefaultDateRange = (lower, upper) => (dispatch, getState) => {
  const isAtDefaultDateRange = isEqual(
    getState().data.patrolFilter.filter.date_range,
    INITIAL_FILTER_STATE.filter.date_range
  );

  INITIAL_FILTER_STATE.filter.date_range.lower = lower;
  INITIAL_FILTER_STATE.filter.date_range.upper = upper;

  if (isAtDefaultDateRange) {
    dispatch({ payload: { filter: { date_range: { lower, upper } } }, type: UPDATE_PATROL_FILTER });
  }
};

// REDUCER
const patrolFilterReducer = (state = INITIAL_FILTER_STATE, action) => {
  switch (action.type) {
  case UPDATE_PATROL_FILTER:
    return {
      ...state,
      ...action.payload,
      filter: {
        ...state.filter,
        ...action.payload.filter,
      },
    };

  default:
    return filterDateRangeReducer(state, action, defaultDateRange);
  }
};

export default globallyResettableReducer(patrolFilterReducer, INITIAL_FILTER_STATE);
