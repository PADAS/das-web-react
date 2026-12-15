import { render, screen } from '../../../../test-utils';

import SubjectGroupSkeleton from './';

describe('SideBar - SubjectsManager - SubjectGroup - Skeleton', () => {
  test('announces that the subject group is loading', () => {
    render(<SubjectGroupSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading the subject group');
  });

  test('links back to the subjects from the breadcrumb', () => {
    render(<SubjectGroupSkeleton />);

    expect(screen.getByRole('navigation', { name: 'Subject navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Subjects' })).toHaveAttribute('href', '/subjects');
  });

  test('draws the table of the subject group', () => {
    render(<SubjectGroupSkeleton />);

    expect(screen.getByRole('table', { hidden: true })).toBeInTheDocument();
  });

  test('clips the table of the subject group rather than scrolling it', () => {
    render(<SubjectGroupSkeleton />);

    expect(screen.getByRole('status')).toHaveClass('body loading');
  });
});
