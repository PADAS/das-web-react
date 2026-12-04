import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../constants';

import subjectListFilterReducer, {
  INITIAL_STATE,
  setSubjectListGrouped,
  setSubjectListSortBy,
  setSubjectListSortDirection,
  setSubjectListText,
} from './';

describe('ducks - subject-list-filter', () => {
  test('starts grouped, newest first, with no search', () => {
    expect(subjectListFilterReducer(undefined, {})).toEqual({
      grouped: true,
      sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
      sortDirection: SORT_DIRECTION.down,
      text: '',
    });
  });

  test('sets whether the list is grouped', () => {
    expect(subjectListFilterReducer(INITIAL_STATE, setSubjectListGrouped(false)))
      .toEqual({ ...INITIAL_STATE, grouped: false });
  });

  test('sets what the list is sorted by', () => {
    expect(subjectListFilterReducer(INITIAL_STATE, setSubjectListSortBy(MAP_LAYER_SORT_VALUES.ALPHABETICAL)))
      .toEqual({ ...INITIAL_STATE, sortBy: MAP_LAYER_SORT_VALUES.ALPHABETICAL });
  });

  test('sets the sort direction', () => {
    expect(subjectListFilterReducer(INITIAL_STATE, setSubjectListSortDirection(SORT_DIRECTION.up)))
      .toEqual({ ...INITIAL_STATE, sortDirection: SORT_DIRECTION.up });
  });

  test('sets the search text', () => {
    expect(subjectListFilterReducer(INITIAL_STATE, setSubjectListText('ranger')))
      .toEqual({ ...INITIAL_STATE, text: 'ranger' });
  });
});
