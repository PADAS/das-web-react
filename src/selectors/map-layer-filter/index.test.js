import mapLayerFilterReducer, {
  hideSubjects,
  hideSubjectsForSession,
  INITIAL_FILTER_STATE,
  showSubjectsForSession,
} from '../../ducks/map-layer-filter';

import { selectUserHiddenSubjectIDs } from './';

describe('selectors - map layer filter', () => {
  describe('selectUserHiddenSubjectIDs', () => {
    const selectAfter = (...actions) => selectUserHiddenSubjectIDs({
      data: { mapLayerFilter: actions.reduce(mapLayerFilterReducer, INITIAL_FILTER_STATE) },
    });

    test('keeps a subject the user hid that was shown for the session', () => {
      expect(selectAfter(hideSubjects('subject-1'), showSubjectsForSession('subject-1'))).toEqual(['subject-1']);
    });

    test('leaves out a subject hidden only for the session', () => {
      expect(selectAfter(hideSubjectsForSession('subject-1'))).toEqual([]);
    });
  });
});
