import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { render, screen } from '../../../test-utils';
import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../../constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import {
  setMapLayersFilterText,
  setMapLayersGrouped,
  setMapLayersSortBy,
  setMapLayersSortDirection,
} from '../../../ducks/map-layer-filter';
import { TAB_KEYS } from '../utils/constants';

import Filters from './';

jest.mock('../../../ducks/map-layer-filter', () => {
  const actual = jest.requireActual('../../../ducks/map-layer-filter');

  return {
    __esModule: true,
    ...actual,
    default: actual.default,
    setMapLayersFilterText: jest.fn(),
    setMapLayersGrouped: jest.fn(),
    setMapLayersSortBy: jest.fn(),
    setMapLayersSortDirection: jest.fn(),
  };
});

describe('SideBar - MapLayersTab - Filters', () => {
  let store;
  beforeEach(() => {
    setMapLayersFilterText.mockImplementation(() => () => {});
    setMapLayersGrouped.mockImplementation(() => () => {});
    setMapLayersSortBy.mockImplementation(() => () => {});
    setMapLayersSortDirection.mockImplementation(() => () => {});

    store = {
      data: {
        mapLayerFilter: {
          grouped: true,
          sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
          sortDirection: SORT_DIRECTION.down,
          text: '',
        },
      },
      view: {},
    };
  });

  const renderFilters = (props, overrideStore) => render(
    <Provider store={mockStore({ ...store, ...overrideStore })}>
      <Filters tab={TAB_KEYS.SUBJECTS} {...props} />
    </Provider>
  );

  it('searches map layers by text when the user types in the search bar', async () => {
    renderFilters();

    expect(setMapLayersFilterText).not.toHaveBeenCalled();

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search layers' }), 's');

    expect(setMapLayersFilterText).toHaveBeenCalledTimes(1);
    expect(setMapLayersFilterText).toHaveBeenCalledWith('s');
  });

  it('clears the map layers search when the user clicks the clear search button', async () => {
    store.data.mapLayerFilter.text = 's';
    renderFilters();

    expect(setMapLayersFilterText).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(setMapLayersFilterText).toHaveBeenCalledTimes(1);
    expect(setMapLayersFilterText).toHaveBeenCalledWith('');
  });

  it('does not show the sorting buttons if the current tab is not subjects', async () => {
    renderFilters({ tab: TAB_KEYS.ANALYZERS });

    expect(screen.queryByRole('button', { name: 'Ungroup the list' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open sort options' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sort in ascending order' })).toBeNull();
  });

  it('shows the sorting buttons if the current tab is subjects', async () => {
    renderFilters();

    expect(screen.getByRole('button', { name: 'Ungroup the list' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open sort options' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sort in ascending order' })).toBeVisible();
  });

  it('shows the grouping and sort of the map layers', async () => {
    store.data.mapLayerFilter.grouped = false;
    store.data.mapLayerFilter.sortBy = MAP_LAYER_SORT_VALUES.ALPHABETICAL;
    store.data.mapLayerFilter.sortDirection = SORT_DIRECTION.up;
    renderFilters();

    expect(screen.getByRole('button', { name: 'Group the list' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Open sort options' })).toHaveTextContent('Alphabetical');
    expect(screen.getByRole('button', { name: 'Sort in descending order' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ungroups the map layers when clicking the group button', async () => {
    renderFilters();

    await userEvent.click(screen.getByRole('button', { name: 'Ungroup the list' }));

    expect(setMapLayersGrouped).toHaveBeenCalledWith(false);
  });

  it('sorts the map layers by the option chosen from the sort menu', async () => {
    renderFilters();

    await userEvent.click(screen.getByRole('button', { name: 'Open sort options' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Sort alphabetically' }));

    expect(setMapLayersSortBy).toHaveBeenCalledWith(MAP_LAYER_SORT_VALUES.ALPHABETICAL);
  });

  it('changes the sort direction of the map layers when clicking the sort direction button', async () => {
    renderFilters();

    await userEvent.click(screen.getByRole('button', { name: 'Sort in ascending order' }));

    expect(setMapLayersSortDirection).toHaveBeenCalledWith(SORT_DIRECTION.up);
  });
});
