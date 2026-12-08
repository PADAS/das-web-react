import omit from 'lodash/omit';

import globallyResettableReducer from '../../reducers/global-resettable';

// Actions
export const SET_SUBJECT_TREE_NODE_EXPANDED = 'SUBJECTS_TAB.SET_SUBJECT_TREE_NODE_EXPANDED';
export const SET_SUBJECT_TYPE_TAB_KEY = 'SUBJECTS_TAB.SET_SUBJECT_TYPE_TAB_KEY';

// Action creators
export const setSubjectTreeNodeExpanded = (subjectTreeNodeId, isExpanded) => ({
  payload: { isExpanded, subjectTreeNodeId },
  type: SET_SUBJECT_TREE_NODE_EXPANDED,
});

export const setSubjectTypeTabKey = (subjectTypeTabKey) => ({
  payload: subjectTypeTabKey,
  type: SET_SUBJECT_TYPE_TAB_KEY,
});

// Reducer
export const INITIAL_STATE = {
  expandedSubjectTreeNodeIds: {},
  subjectTypeTabKey: null,
};

const subjectsTabReducer = (state, { payload, type }) => {
  switch (type) {
  case SET_SUBJECT_TREE_NODE_EXPANDED:
    return {
      ...state,
      expandedSubjectTreeNodeIds: payload.isExpanded
        ? { ...state.expandedSubjectTreeNodeIds, [payload.subjectTreeNodeId]: true }
        : omit(state.expandedSubjectTreeNodeIds, payload.subjectTreeNodeId),
    };

  case SET_SUBJECT_TYPE_TAB_KEY:
    return { ...state, subjectTypeTabKey: payload };

  default:
    return state;
  }
};

export default globallyResettableReducer(subjectsTabReducer, INITIAL_STATE);
