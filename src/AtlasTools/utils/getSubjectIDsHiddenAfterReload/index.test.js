import mapLayerFilterReducer, {
  hideSubjects,
  hideSubjectsForSession,
  INITIAL_FILTER_STATE,
} from '../../../ducks/map-layer-filter';

import getSubjectIDsHiddenAfterReload from './';

const RESTORABLE_STORAGE_KEY = 'er-web-restorable:mapLayerFilter';

describe('AtlasTools - utils - getSubjectIDsHiddenAfterReload', () => {
  let state;
  beforeEach(() => {
    const mapLayerFilter = [hideSubjects('subject-1'), hideSubjectsForSession('subject-2')]
      .reduce(mapLayerFilterReducer, INITIAL_FILTER_STATE);
    state = { data: { mapLayerFilter } };
  });

  afterEach(() => {
    window.localStorage.removeItem(RESTORABLE_STORAGE_KEY);
  });

  test('gives the subjects the user hid when map layers are restored on reload', () => {
    window.localStorage.setItem(RESTORABLE_STORAGE_KEY, JSON.stringify({ restore: true }));

    expect(getSubjectIDsHiddenAfterReload(state)).toEqual(['subject-1']);
  });

  test('gives no subjects when map layers are not restored on reload', () => {
    window.localStorage.setItem(RESTORABLE_STORAGE_KEY, JSON.stringify({ restore: false }));

    expect(getSubjectIDsHiddenAfterReload(state)).toEqual([]);
  });
});
