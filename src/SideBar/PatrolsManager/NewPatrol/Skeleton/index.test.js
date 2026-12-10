import { render, screen } from '../../../../test-utils';

import NewPatrolSkeleton from './';

describe('SideBar - PatrolsManager - NewPatrol - Skeleton', () => {
  test('announces that the patrol data is loading', () => {
    render(<NewPatrolSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
  });

  test('shows the breadcrumb and state of a new patrol', () => {
    render(<NewPatrolSkeleton />);

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('href', '/patrols');
    expect(screen.getByText('New Patrol')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('New')).toBeVisible();
  });

  test('cancels back to the patrols feed, and cannot save yet', () => {
    render(<NewPatrolSkeleton />);

    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/patrols');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
