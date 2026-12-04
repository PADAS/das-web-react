import { createTransform } from 'redux-persist';
import isEqual from 'react-fast-compare';
import omit from 'lodash/omit';

import { SET_TIME_SLIDER_ACTIVE_STATE } from './timeslider';

// Kept on a session range under a symbol, which requests, comparisons and
// storage all skip, as do the copies redux-persist makes of the filter state.
export const USER_DATE_RANGE = Symbol('userDateRange');

export const UPDATE_DATE_RANGE = 'UPDATE_DATE_RANGE';
export const UPDATE_SESSION_DATE_RANGE = 'UPDATE_SESSION_DATE_RANGE';
export const RESET_DATE_RANGE = 'RESET_DATE_RANGE';

export const updateGlobalDateRange = update => dispatch => dispatch({
  payload: update,
  type: UPDATE_DATE_RANGE,
});

// The user's own range stays stored, and comes back when the time slider
// closes, on reload, or once the user sets a range themselves.
export const updateGlobalDateRangeForSession = (dateRange) => ({
  payload: dateRange,
  type: UPDATE_SESSION_DATE_RANGE,
});

export const resetGlobalDateRange = () => dispatch => dispatch({
  type: RESET_DATE_RANGE,
});

// The default range moves with the day, so it is stored as absent and restored
// as the default of the day the app loads, not the one it was stored on.
export const withDefaultDateRangePersistence = (storageConfig, initialFilterState) => ({
  ...storageConfig,
  transforms: [
    ...(storageConfig.transforms ?? []),
    createTransform(
      (filter) => {
        const userFilter = filter.date_range?.[USER_DATE_RANGE]
          ? { ...filter, date_range: filter.date_range[USER_DATE_RANGE] }
          : filter;

        return isEqual(userFilter.date_range, initialFilterState.filter.date_range)
          ? omit(userFilter, 'date_range')
          : userFilter;
      },
      (filter) => filter.date_range ? filter : { ...filter, date_range: { ...initialFilterState.filter.date_range } },
      { whitelist: ['filter'] }
    ),
  ],
});

const setDateRange = (filterState, dateRange) => ({
  ...filterState,
  filter: { ...filterState.filter, date_range: dateRange },
});

// The Events and Patrols filters share one date range.
export const filterDateRangeReducer = (filterState, action, defaultDateRange) => {
  const dateRange = filterState.filter.date_range;

  switch (action.type) {
  case RESET_DATE_RANGE:
    return setDateRange(filterState, defaultDateRange);

  case SET_TIME_SLIDER_ACTIVE_STATE:
    return !action.payload && dateRange[USER_DATE_RANGE]
      ? setDateRange(filterState, dateRange[USER_DATE_RANGE])
      : filterState;

  // The date pickers spread the shown range, session range included, into
  // their update, which would otherwise carry the user's old range along.
  case UPDATE_DATE_RANGE:
    return setDateRange(filterState, omit(action.payload, USER_DATE_RANGE));

  case UPDATE_SESSION_DATE_RANGE:
    return setDateRange(filterState, {
      ...action.payload,
      [USER_DATE_RANGE]: dateRange[USER_DATE_RANGE] ?? { lower: dateRange.lower, upper: dateRange.upper },
    });

  default:
    return filterState;
  }
};
