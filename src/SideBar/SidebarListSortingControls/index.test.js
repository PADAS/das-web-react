import userEvent from '@testing-library/user-event';

import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../constants';
import { render, screen } from '../../test-utils';

import SidebarListSortingControls from './';

describe('SideBar - SidebarListSortingControls', () => {
  let onGroupedChange;
  let onSortByChange;
  let onSortDirectionChange;

  beforeEach(() => {
    onGroupedChange = jest.fn();
    onSortByChange = jest.fn();
    onSortDirectionChange = jest.fn();
  });

  const renderSidebarListSortingControls = (props = {}) => render(<SidebarListSortingControls
    grouped
    onGroupedChange={onGroupedChange}
    onSortByChange={onSortByChange}
    onSortDirectionChange={onSortDirectionChange}
    sortBy={MAP_LAYER_SORT_VALUES.LAST_UPDATE}
    sortDirection={SORT_DIRECTION.down}
    {...props}
  />);

  test('ungroups a grouped list', async () => {
    renderSidebarListSortingControls();

    const groupButton = screen.getByRole('button', { name: 'Ungroup the list' });

    expect(groupButton).toHaveTextContent('Grouped');
    expect(groupButton).toHaveAttribute('aria-pressed', 'false');
    expect(groupButton).not.toHaveClass('active');

    await userEvent.click(groupButton);

    expect(onGroupedChange).toHaveBeenCalledWith(false);
  });

  test('groups an ungrouped list', async () => {
    renderSidebarListSortingControls({ grouped: false });

    const groupButton = screen.getByRole('button', { name: 'Group the list' });

    expect(groupButton).toHaveTextContent('Ungrouped');
    expect(groupButton).toHaveAttribute('aria-pressed', 'true');
    expect(groupButton).toHaveClass('active');

    await userEvent.click(groupButton);

    expect(onGroupedChange).toHaveBeenCalledWith(true);
  });

  test('shows the sort it uses, highlighting any sort but the latest update', () => {
    const { rerender } = renderSidebarListSortingControls();

    const sortByButton = screen.getByRole('button', { name: 'Open sort options' });

    expect(sortByButton).toHaveTextContent('Last update');
    expect(sortByButton).not.toHaveClass('active');

    rerender(<SidebarListSortingControls
      grouped
      onGroupedChange={onGroupedChange}
      onSortByChange={onSortByChange}
      onSortDirectionChange={onSortDirectionChange}
      sortBy={MAP_LAYER_SORT_VALUES.ALPHABETICAL}
      sortDirection={SORT_DIRECTION.down}
    />);

    expect(sortByButton).toHaveTextContent('Alphabetical');
    expect(sortByButton).toHaveClass('active');
  });

  test('changes the sort from its menu, checking the sort in use', async () => {
    renderSidebarListSortingControls();

    const sortByButton = screen.getByRole('button', { name: 'Open sort options' });
    await userEvent.click(sortByButton);

    expect(sortByButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitemradio', { name: 'Sort by last update' })).toHaveAttribute('aria-checked', 'true');

    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Sort alphabetically' }));

    expect(sortByButton).toHaveAttribute('aria-expanded', 'false');
    expect(onSortByChange).toHaveBeenCalledWith(MAP_LAYER_SORT_VALUES.ALPHABETICAL);
  });

  test('navigates the sort menu with the keyboard and returns focus to its button', async () => {
    renderSidebarListSortingControls();

    const sortByButton = screen.getByRole('button', { name: 'Open sort options' });
    await userEvent.click(sortByButton);

    expect(await screen.findByRole('menu', { name: 'Sort options' })).toHaveFocus();

    await userEvent.keyboard('[ArrowDown]');

    expect(screen.getByRole('menuitemradio', { name: 'Sort by last update' })).toHaveFocus();

    await userEvent.keyboard('[End]');

    expect(screen.getByRole('menuitemradio', { name: 'Sort alphabetically' })).toHaveFocus();

    await userEvent.keyboard('[Home]');

    expect(screen.getByRole('menuitemradio', { name: 'Sort by last update' })).toHaveFocus();

    await userEvent.keyboard('[Escape]');

    expect(sortByButton).toHaveFocus();
    expect(onSortByChange).not.toHaveBeenCalled();
  });

  test('sorts in ascending order when the list is in descending order', async () => {
    renderSidebarListSortingControls();

    const sortDirectionButton = screen.getByRole('button', { name: 'Sort in ascending order' });

    expect(sortDirectionButton).toHaveAttribute('aria-pressed', 'false');
    expect(sortDirectionButton).toHaveAttribute('title', 'Sort in ascending order');
    expect(sortDirectionButton).not.toHaveClass('active');

    await userEvent.click(sortDirectionButton);

    expect(onSortDirectionChange).toHaveBeenCalledWith(SORT_DIRECTION.up);
  });

  test('sorts in descending order when the list is in ascending order', async () => {
    renderSidebarListSortingControls({ sortDirection: SORT_DIRECTION.up });

    const sortDirectionButton = screen.getByRole('button', { name: 'Sort in descending order' });

    expect(sortDirectionButton).toHaveAttribute('aria-pressed', 'true');
    expect(sortDirectionButton).toHaveClass('active');

    await userEvent.click(sortDirectionButton);

    expect(onSortDirectionChange).toHaveBeenCalledWith(SORT_DIRECTION.down);
  });

  test('passes its class and other props to its root element', () => {
    renderSidebarListSortingControls({ className: 'subjectListSortingControls', 'data-testid': 'sidebarListSortingControls-wrapper' });

    expect(screen.getByTestId('sidebarListSortingControls-wrapper')).toHaveClass('subjectListSortingControls');
  });
});
