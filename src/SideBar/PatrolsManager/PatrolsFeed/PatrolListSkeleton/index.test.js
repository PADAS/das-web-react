import { render, screen } from '../../../../test-utils';

import PatrolListSkeleton, { ROW_COUNT } from './';

describe('SideBar - PatrolsManager - PatrolsFeed - PatrolListSkeleton', () => {
  test('draws enough patrol rows to fill the tallest screens', () => {
    render(<PatrolListSkeleton />);

    expect(screen.getAllByTestId('patrolListSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('lays each row out on the patrol row grid', () => {
    render(<PatrolListSkeleton />);

    screen.getAllByTestId('patrolListSkeleton-row').forEach((row) => {
      expect(row).toHaveClass('patrolRow');
    });
  });

  test('passes other props to its element', () => {
    render(<PatrolListSkeleton title="Patrols" />);

    expect(screen.getByTestId('patrolListSkeleton')).toHaveAttribute('title', 'Patrols');
  });
});
