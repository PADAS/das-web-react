import { act } from 'react';
import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../../constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen } from '../../../test-utils';
import {
  setSubjectListGrouped,
  setSubjectListSortBy,
  setSubjectListSortDirection,
  setSubjectListText,
} from '../../../ducks/subject-list-filter';
import { TrackerContext } from '../../../utils/analytics';

import SubjectListFilters, { TEXT_FILTER_DEBOUNCE_DELAY } from './';

describe('SideBar - SubjectsManager - SubjectListFilters', () => {
  let store;
  let track;

  beforeEach(() => {
    jest.useFakeTimers();

    store = mockStore({
      data: {},
      view: {
        subjectListFilter: {
          grouped: true,
          sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
          sortDirection: SORT_DIRECTION.down,
          text: '',
        },
      },
    });
    track = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const renderSubjectListFilters = () => render(<Provider store={store}>
    <TrackerContext.Provider value={{ track }}>
      <SubjectListFilters />
    </TrackerContext.Provider>
  </Provider>);

  const setupUser = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  test('is a search landmark', () => {
    renderSubjectListFilters();

    expect(screen.getByRole('search', { name: 'Subjects' })).toBeInTheDocument();
  });

  test('searches the subjects once the user stops typing', async () => {
    const user = setupUser();
    renderSubjectListFilters();

    await user.type(screen.getByRole('searchbox', { name: 'Search subjects' }), 'ran');

    expect(screen.getByRole('searchbox', { name: 'Search subjects' })).toHaveValue('ran');
    expect(store.getActions()).toEqual([]);

    act(() => jest.advanceTimersByTime(TEXT_FILTER_DEBOUNCE_DELAY));

    expect(store.getActions()).toEqual([setSubjectListText('ran')]);
    expect(track).toHaveBeenCalledWith('Change the subject search');
  });

  test('clears the search at once, dropping the search still waiting', async () => {
    const user = setupUser();
    renderSubjectListFilters();

    await user.type(screen.getByRole('searchbox', { name: 'Search subjects' }), 'ran');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    act(() => jest.advanceTimersByTime(TEXT_FILTER_DEBOUNCE_DELAY));

    expect(screen.getByRole('searchbox', { name: 'Search subjects' })).toHaveValue('');
    expect(store.getActions()).toEqual([setSubjectListText('')]);
    expect(track).toHaveBeenCalledWith('Clear the subject search');
  });

  test('keeps the search still waiting when it unmounts', async () => {
    const user = setupUser();
    const { unmount } = renderSubjectListFilters();

    await user.type(screen.getByRole('searchbox', { name: 'Search subjects' }), 'ran');
    unmount();

    expect(store.getActions()).toEqual([setSubjectListText('ran')]);
  });

  test('ungroups the subject list', async () => {
    const user = setupUser();
    renderSubjectListFilters();

    await user.click(screen.getByRole('button', { name: 'Ungroup the list' }));

    expect(store.getActions()).toEqual([setSubjectListGrouped(false)]);
    expect(track).toHaveBeenCalledWith('Ungroup the subject list');
  });

  test('sorts the subject list by the option chosen', async () => {
    const user = setupUser();
    renderSubjectListFilters();

    await user.click(screen.getByRole('button', { name: 'Open sort options' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Sort alphabetically' }));

    expect(store.getActions()).toEqual([setSubjectListSortBy(MAP_LAYER_SORT_VALUES.ALPHABETICAL)]);
    expect(track).toHaveBeenCalledWith('Sort the subject list', MAP_LAYER_SORT_VALUES.ALPHABETICAL);
  });

  test('changes the sort direction of the subject list', async () => {
    const user = setupUser();
    renderSubjectListFilters();

    await user.click(screen.getByRole('button', { name: 'Sort in ascending order' }));

    expect(store.getActions()).toEqual([setSubjectListSortDirection(SORT_DIRECTION.up)]);
    expect(track).toHaveBeenCalledWith('Change the subject sort direction', SORT_DIRECTION.up);
  });
});
