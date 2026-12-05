import { FETCH_ANALYZERS_ERROR, FETCH_ANALYZERS_SUCCESS } from '../analyzers';
import { FETCH_FEATURESETS_ERROR, FETCH_FEATURESETS_SUCCESS } from '../features';
import { FETCH_SUBJECT_GROUPS_SUCCESS } from '../subjects';
import globallyResettableReducer from '../../reducers/global-resettable';

// Reducer
// A failed fetch counts as loaded, so its list shows its error or empty state.
export const INITIAL_STATE = { analyzers: false, featureSets: false, subjectGroups: false };

const mapLayersLoadedReducer = (state, { type }) => {
  switch (type) {
  case FETCH_ANALYZERS_ERROR:
  case FETCH_ANALYZERS_SUCCESS:
    return { ...state, analyzers: true };

  case FETCH_FEATURESETS_ERROR:
  case FETCH_FEATURESETS_SUCCESS:
    return { ...state, featureSets: true };

  case FETCH_SUBJECT_GROUPS_SUCCESS:
    return { ...state, subjectGroups: true };

  default:
    return state;
  }
};

export default globallyResettableReducer(mapLayersLoadedReducer, INITIAL_STATE);
