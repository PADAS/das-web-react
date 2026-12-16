import { render, screen } from '../../../../test-utils';

import LegFormSkeleton from './';

describe('SideBar - PatrolsManager - LegForm - Skeleton', () => {
  test('draws the static fields and the patrol type field', () => {
    render(<LegFormSkeleton />);

    expect(screen.getAllByTestId('legFormSkeleton-field')).toHaveLength(9);
  });

  test('hides the auto-start checkbox of a leg that is not the first', () => {
    render(<LegFormSkeleton />);

    const checkboxes = screen.getAllByTestId('legFormSkeleton-checkbox');

    expect(checkboxes[0]).toHaveClass('hidden');
    expect(checkboxes[1]).not.toHaveClass('hidden');
  });

  test('shows the auto-start checkbox of the first leg', () => {
    render(<LegFormSkeleton isFirstLeg />);

    expect(screen.getAllByTestId('legFormSkeleton-checkbox')[0]).not.toHaveClass('hidden');
  });

  test('draws only the times and locations of a pause', () => {
    render(<LegFormSkeleton isPause />);

    expect(screen.getAllByTestId('legFormSkeleton-field')).toHaveLength(4);
    expect(screen.queryByTestId('legFormSkeleton-checkbox')).not.toBeInTheDocument();
  });

  test('passes other props to its element', () => {
    render(<LegFormSkeleton data-testid="legFormSkeleton-wrapper" />);

    expect(screen.getByTestId('legFormSkeleton-wrapper'))
      .toContainElement(screen.getAllByTestId('legFormSkeleton-field')[0]);
  });
});
