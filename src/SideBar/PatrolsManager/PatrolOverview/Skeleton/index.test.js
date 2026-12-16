import { render, screen } from '../../../../test-utils';

import PatrolOverviewSkeleton from './';

describe('SideBar - PatrolsManager - PatrolOverview - Skeleton', () => {
  test('announces that the patrol data is loading', () => {
    render(<PatrolOverviewSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
  });

  test('links back to the patrols feed', () => {
    render(<PatrolOverviewSkeleton />);

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('href', '/patrols');
  });

  test('keeps the close button of the header working', () => {
    render(<PatrolOverviewSkeleton />);

    expect(screen.getByRole('link', { name: 'Close sidebar' })).toHaveAttribute('href', '/');
  });

  test('shows the overview tab, and the history tab disabled until the patrol loads', () => {
    render(<PatrolOverviewSkeleton />);

    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'History' })).toBeDisabled();
  });

  test('holds the labels of the footer buttons to take their widths', () => {
    render(<PatrolOverviewSkeleton />);

    expect(screen.getAllByTestId('footerActionButtonSkeleton').map((bar) => bar.textContent))
      .toEqual(['Note', 'Attachment', 'Event', 'Save']);
  });
});
