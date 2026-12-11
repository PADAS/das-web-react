import { render, screen } from '../../../../test-utils';

import ActivitySkeleton from './';

describe('SideBar - PatrolsManager - Activity - Skeleton', () => {
  test('draws a placeholder for each of the five figures', () => {
    render(<ActivitySkeleton />);

    expect(screen.getAllByTestId('activitySkeleton-stat')).toHaveLength(5);
  });

  test('draws a few activity items', () => {
    render(<ActivitySkeleton />);

    expect(screen.getAllByTestId('activitySkeleton-item')).toHaveLength(3);
  });

  test('passes other props to its element', () => {
    render(<ActivitySkeleton data-testid="activitySkeleton-wrapper" />);

    expect(screen.getByTestId('activitySkeleton-wrapper')).toContainElement(
      screen.getAllByTestId('activitySkeleton-stat')[0]
    );
  });
});
