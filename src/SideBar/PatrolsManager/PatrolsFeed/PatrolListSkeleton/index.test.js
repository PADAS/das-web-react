import { render, screen } from '../../../../test-utils';

import PatrolListSkeleton from './';

describe('SideBar - PatrolsManager - PatrolsFeed - PatrolListSkeleton', () => {
  test('draws a page of patrol rows', () => {
    render(<PatrolListSkeleton />);

    expect(screen.getAllByTestId('patrolListSkeleton-row')).toHaveLength(8);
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
