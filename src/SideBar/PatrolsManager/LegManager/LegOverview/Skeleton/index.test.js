import { render, screen } from '../../../../../test-utils';

import LegOverviewSkeleton from './';

describe('SideBar - PatrolsManager - LegManager - LegOverview - Skeleton', () => {
  test('announces that the patrol data is loading', () => {
    render(<LegOverviewSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
  });

  test('links back to the patrols feed', () => {
    render(<LegOverviewSkeleton />);

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('href', '/patrols');
  });

  test('draws the patrol title and leg crumbs after the patrols one', () => {
    render(<LegOverviewSkeleton />);

    expect(screen.getByTestId('legOverviewSkeleton-patrolCrumb')).toBeInTheDocument();
    expect(screen.getByTestId('legOverviewSkeleton-legCrumb')).toBeInTheDocument();
  });

  test('keeps the close button of the header working', () => {
    render(<LegOverviewSkeleton />);

    expect(screen.getByRole('link', { name: 'Close sidebar' })).toHaveAttribute('href', '/');
  });

  test('draws the plan and the activity figures', () => {
    render(<LegOverviewSkeleton />);

    expect(screen.getByTestId('legOverviewSkeleton-staticFields')).toBeInTheDocument();
    expect(screen.getByTestId('schemaSummarySkeleton')).toBeInTheDocument();
    expect(screen.getAllByTestId('activitySkeleton-stat')).toHaveLength(5);
  });

  test('holds the labels of the footer buttons to take their widths', () => {
    render(<LegOverviewSkeleton />);

    expect(screen.getAllByTestId('footerActionButtonSkeleton').map((bar) => bar.textContent))
      .toEqual(['Note', 'Attachment', 'Event', 'Edit', 'Save']);
  });
});
