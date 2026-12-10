import { render, screen } from '../../test-utils';

import PatrolListSkeleton from './';

describe('PatrolList - PatrolListSkeleton', () => {
  test('draws a page of patrol list items', () => {
    render(<PatrolListSkeleton />);

    expect(screen.getAllByTestId('patrolListSkeleton-row')).toHaveLength(8);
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
