import { render, screen } from '../../../../test-utils';

import SubjectOverviewSkeleton from './';

describe('SideBar - SubjectsManager - SubjectOverview - Skeleton', () => {
  test('announces that the subject is loading', () => {
    render(<SubjectOverviewSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading the subject');
  });

  test('links back to the subjects from the breadcrumb', () => {
    render(<SubjectOverviewSkeleton />);

    expect(screen.getByRole('navigation', { name: 'Subject navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Subjects' })).toHaveAttribute('href', '/subjects');
  });

  test('draws the four map buttons of the subject', () => {
    render(<SubjectOverviewSkeleton />);

    expect(screen.getAllByTestId('subjectsMapActionsSkeleton-button')).toHaveLength(4);
  });

  test('shows the overview tab selected and the other tabs disabled', () => {
    render(<SubjectOverviewSkeleton />);

    expect(screen.getByRole('tablist', { name: 'Subject details' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Links' })).toBeDisabled();
    expect(screen.getByRole('tab', { name: 'Historical Data' })).toBeDisabled();
  });

  test('draws the status section of the overview', () => {
    render(<SubjectOverviewSkeleton />);

    expect(screen.getByRole('heading', { hidden: true, name: 'Status' })).toBeInTheDocument();
    expect(screen.getByTestId('subjectOverviewSkeleton')).toHaveTextContent('Last update');
  });
});
