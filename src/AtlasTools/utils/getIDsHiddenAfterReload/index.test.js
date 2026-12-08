import mapLayerFilterReducer, {
  hideSubjects,
  hideSubjectsForSession,
  INITIAL_FILTER_STATE,
} from '../../../ducks/map-layer-filter';

import getIDsHiddenAfterReload from './';

const RESTORABLE_STORAGE_KEY = 'er-web-restorable:mapLayerFilter';

describe('AtlasTools - utils - getIDsHiddenAfterReload', () => {
  let state;
  beforeEach(() => {
    const mapLayerFilter = [hideSubjects('subject-1'), hideSubjectsForSession('subject-2')]
      .reduce(mapLayerFilterReducer, INITIAL_FILTER_STATE);
    state = { data: { mapLayerFilter } };
  });

  afterEach(() => {
    window.localStorage.removeItem(RESTORABLE_STORAGE_KEY);
  });

  test('gives the ids the user hid when map layers are restored on reload', () => {
    window.localStorage.setItem(RESTORABLE_STORAGE_KEY, JSON.stringify({ restore: true }));

    expect(getIDsHiddenAfterReload(state, 'hiddenSubjectIDs')).toEqual(['subject-1']);
  });

  test('gives no ids when map layers are not restored on reload', () => {
    window.localStorage.setItem(RESTORABLE_STORAGE_KEY, JSON.stringify({ restore: false }));

    expect(getIDsHiddenAfterReload(state, 'hiddenSubjectIDs')).toEqual([]);
  });
});
