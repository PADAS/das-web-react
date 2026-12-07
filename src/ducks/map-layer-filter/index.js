import { createTransform } from 'redux-persist';
import omit from 'lodash/omit';
import uniq from 'lodash/uniq';

import { generateOptionalStorageConfig } from '../../reducers/storage-config';
import globallyResettableReducer from '../../reducers/global-resettable';
import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../constants';

export const MAP_LAYER_FILTER_STORAGE_KEY = 'mapLayerFilter';

// Actions
export const SET_GROUPED = 'MAP_LAYER_FILTER.SET_GROUPED';

export const SET_SORT_BY = 'MAP_LAYER_FILTER.SET_SORT_BY';

export const SET_SORT_DIRECTION = 'MAP_LAYER_FILTER.SET_SORT_DIRECTION';

export const SET_TEXT = 'MAP_LAYER_FILTER.SET_TEXT';

const HIDE_SUBJECTS = 'HIDE_SUBJECTS';
const SHOW_SUBJECTS = 'SHOW_SUBJECTS';

const HIDE_FEATURES = 'HIDE_FEATURES';
const SHOW_FEATURES = 'SHOW_FEATURES';

const HIDE_ANALYZERS = 'HIDE_ANALYZERS';
const SHOW_ANALYZERS = 'SHOW_ANALYZERS';

const DISPLAY_REPORTS_ON_MAP = 'DISPLAY_REPORTS_ON_MAP';

const FOR_SESSION_META = { isForSession: true };

// Action creators
export const hideSubjects = (...subjectIDs) => ({
  type: HIDE_SUBJECTS,
  payload: subjectIDs,
});

export const showSubjects = (...subjectIDs) => ({
  type: SHOW_SUBJECTS,
  payload: subjectIDs,
});

export const hideFeatures = (...featureIDs) => ({
  type: HIDE_FEATURES,
  payload: featureIDs,
});

export const showFeatures = (...featureIDs) => ({
  type: SHOW_FEATURES,
  payload: featureIDs,
});

export const hideAnalyzers = (...analyzerFeatureIDs) => ({
  type: HIDE_ANALYZERS,
  payload: analyzerFeatureIDs,
});

export const showAnalyzers = (...analyzerFeatureIDs) => ({
  type: SHOW_ANALYZERS,
  payload: analyzerFeatureIDs,
});

export const displayReportsOnMapState = (enabled) => ({
  type: DISPLAY_REPORTS_ON_MAP,
  payload: enabled,
});

export const setMapLayersFilterText = (text) => ({ payload: text, type: SET_TEXT });

export const hideSubjectsForSession = (...subjectIDs) => ({ ...hideSubjects(...subjectIDs), meta: FOR_SESSION_META });

export const showSubjectsForSession = (...subjectIDs) => ({ ...showSubjects(...subjectIDs), meta: FOR_SESSION_META });

export const showFeaturesForSession = (...featureIDs) => ({ ...showFeatures(...featureIDs), meta: FOR_SESSION_META });

export const showAnalyzersForSession = (...analyzerFeatureIDs) => ({
  ...showAnalyzers(...analyzerFeatureIDs),
  meta: FOR_SESSION_META,
});

export const setMapLayersFilterTextForSession = (text) => ({
  ...setMapLayersFilterText(text),
  meta: FOR_SESSION_META,
});

export const setMapLayersGrouped = (grouped) => ({ payload: grouped, type: SET_GROUPED });

export const setMapLayersSortBy = (sortBy) => ({ payload: sortBy, type: SET_SORT_BY });

export const setMapLayersSortDirection = (sortDirection) => ({ payload: sortDirection, type: SET_SORT_DIRECTION });

// Reducer
export const INITIAL_FILTER_STATE = {
  grouped: true,
  hiddenAnalyzerIDs: [],
  hiddenFeatureIDs: [],
  hiddenSubjectIDs: [],
  isHiddenByUserByAnalyzerID: {},
  isHiddenByUserByFeatureID: {},
  isHiddenByUserBySubjectID: {},
  showReportsOnMap: true,
  sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
  sortDirection: SORT_DIRECTION.down,
  text: '',
  userText: null,
};

const calcUserHiddenIDs = (hiddenIDs, isHiddenByUserByID) => [
  ...hiddenIDs.filter((id) => !Object.hasOwn(isHiddenByUserByID, id)),
  ...Object.keys(isHiddenByUserByID).filter((id) => isHiddenByUserByID[id]),
];

export const USER_VALUE_MAP = {
  hiddenAnalyzerIDs: (state) => calcUserHiddenIDs(state.hiddenAnalyzerIDs, state.isHiddenByUserByAnalyzerID),
  hiddenFeatureIDs: (state) => calcUserHiddenIDs(state.hiddenFeatureIDs, state.isHiddenByUserByFeatureID),
  hiddenSubjectIDs: (state) => calcUserHiddenIDs(state.hiddenSubjectIDs, state.isHiddenByUserBySubjectID),
  text: (state) => state.userText ?? state.text,
};

// Changes for the session are not stored, so the stored copy is written as if
// they had never been made.
const withoutSessionChangesTransform = createTransform(
  (inboundState, key, state) => USER_VALUE_MAP[key](state),
  (outboundState) => outboundState,
  { whitelist: Object.keys(USER_VALUE_MAP) }
);

const optionalStorageConfig = generateOptionalStorageConfig(MAP_LAYER_FILTER_STORAGE_KEY, INITIAL_FILTER_STATE);

export const mapLayerFilterPersistenceConfig = {
  ...optionalStorageConfig,
  blacklist: ['isHiddenByUserByAnalyzerID', 'isHiddenByUserByFeatureID', 'isHiddenByUserBySubjectID', 'userText'],
  transforms: [withoutSessionChangesTransform, ...optionalStorageConfig.transforms],
};

// Only the first change for the session to an id is recorded; a user change
// drops it.
const updateIsHiddenByUserByID = (isHiddenByUserByID, hiddenIDs, action) => {
  if (!action.meta?.isForSession) return omit(isHiddenByUserByID, action.payload);

  const hiddenIDSet = new Set(hiddenIDs);

  return { ...Object.fromEntries(action.payload.map((id) => [id, hiddenIDSet.has(id)])), ...isHiddenByUserByID };
};

const mapLayerFilterReducer = (state, action) => {
  switch (action.type) {
  case HIDE_SUBJECTS:
    return {
      ...state,
      hiddenSubjectIDs: uniq([...action.payload, ...state.hiddenSubjectIDs]),
      isHiddenByUserBySubjectID: updateIsHiddenByUserByID(
        state.isHiddenByUserBySubjectID,
        state.hiddenSubjectIDs,
        action
      ),
    };

  case SHOW_SUBJECTS:
    return {
      ...state,
      hiddenSubjectIDs: state.hiddenSubjectIDs.filter((item) => !action.payload.includes(item)),
      isHiddenByUserBySubjectID: updateIsHiddenByUserByID(
        state.isHiddenByUserBySubjectID,
        state.hiddenSubjectIDs,
        action
      ),
    };

  case HIDE_FEATURES:
    return {
      ...state,
      hiddenFeatureIDs: uniq([...action.payload, ...state.hiddenFeatureIDs]),
      isHiddenByUserByFeatureID: updateIsHiddenByUserByID(
        state.isHiddenByUserByFeatureID,
        state.hiddenFeatureIDs,
        action
      ),
    };

  case SHOW_FEATURES:
    return {
      ...state,
      hiddenFeatureIDs: state.hiddenFeatureIDs.filter((item) => !action.payload.includes(item)),
      isHiddenByUserByFeatureID: updateIsHiddenByUserByID(
        state.isHiddenByUserByFeatureID,
        state.hiddenFeatureIDs,
        action
      ),
    };

  case DISPLAY_REPORTS_ON_MAP:
    return { ...state, showReportsOnMap: action.payload };

  case HIDE_ANALYZERS:
    return {
      ...state,
      hiddenAnalyzerIDs: uniq([...action.payload, ...state.hiddenAnalyzerIDs]),
      isHiddenByUserByAnalyzerID: updateIsHiddenByUserByID(
        state.isHiddenByUserByAnalyzerID,
        state.hiddenAnalyzerIDs,
        action
      ),
    };

  case SHOW_ANALYZERS:
    return {
      ...state,
      hiddenAnalyzerIDs: state.hiddenAnalyzerIDs.filter((item) => !action.payload.includes(item)),
      isHiddenByUserByAnalyzerID: updateIsHiddenByUserByID(
        state.isHiddenByUserByAnalyzerID,
        state.hiddenAnalyzerIDs,
        action
      ),
    };

  case SET_GROUPED:
    return { ...state, grouped: action.payload };

  case SET_SORT_BY:
    return { ...state, sortBy: action.payload };

  case SET_SORT_DIRECTION:
    return { ...state, sortDirection: action.payload };

  case SET_TEXT:
    return {
      ...state,
      text: action.payload,
      userText: action.meta?.isForSession ? state.userText ?? state.text : null,
    };

  default:
    return state;
  }
};

export default globallyResettableReducer(mapLayerFilterReducer, INITIAL_FILTER_STATE);
