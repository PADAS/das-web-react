import { FETCH_ANALYZERS_ERROR, FETCH_ANALYZERS_SUCCESS } from '../analyzers';
import { FETCH_FEATURESETS_ERROR, FETCH_FEATURESETS_SUCCESS } from '../features';
import { FETCH_SUBJECT_GROUPS_SUCCESS } from '../subjects';
import { resetGlobalState } from '../../reducers/global-resettable';

import mapLayersLoadedReducer, { INITIAL_STATE } from './';

describe('Ducks - Map layers loaded', () => {
  test('starts with no map layer list loaded', () => {
    expect(mapLayersLoadedReducer(undefined, { type: 'UNKNOWN' }))
      .toEqual({ analyzers: false, featureSets: false, subjectGroups: false });
  });

  test.each([
    ['analyzers', FETCH_ANALYZERS_SUCCESS],
    ['analyzers', FETCH_ANALYZERS_ERROR],
    ['featureSets', FETCH_FEATURESETS_SUCCESS],
    ['featureSets', FETCH_FEATURESETS_ERROR],
    ['subjectGroups', FETCH_SUBJECT_GROUPS_SUCCESS],
  ])('marks only the %s list loaded on %s', (list, type) => {
    expect(mapLayersLoadedReducer(INITIAL_STATE, { type })).toEqual({ ...INITIAL_STATE, [list]: true });
  });

  test('forgets every loaded list on a global reset', () => {
    const loadedState = { analyzers: true, featureSets: true, subjectGroups: true };

    expect(mapLayersLoadedReducer(loadedState, resetGlobalState())).toEqual(INITIAL_STATE);
  });
});
