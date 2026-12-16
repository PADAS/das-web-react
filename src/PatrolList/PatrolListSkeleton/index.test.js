import { render, screen } from '../../test-utils';

import PatrolListSkeleton, { ROW_COUNT } from './';

describe('PatrolList - PatrolListSkeleton', () => {
  test('draws enough patrol list items to fill the tallest screens', () => {
    render(<PatrolListSkeleton />);

    expect(screen.getAllByTestId('patrolListSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('lays each row out as a feed list item', () => {
    render(<PatrolListSkeleton />);

    screen.getAllByTestId('patrolListSkeleton-row').forEach((row) => {
      expect(row).toHaveClass('listItem');
    });
  });

  test('passes other props to its element', () => {
    render(<PatrolListSkeleton title="Patrols" />);

    expect(screen.getByTestId('patrolListSkeleton')).toHaveAttribute('title', 'Patrols');
  });
});
