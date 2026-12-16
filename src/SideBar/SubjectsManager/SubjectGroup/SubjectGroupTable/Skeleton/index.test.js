import { render, screen } from '../../../../../test-utils';

import SubjectGroupTableSkeleton, { ROW_COUNT } from './';

describe('SideBar - SubjectsManager - SubjectGroup - SubjectGroupTable - Skeleton', () => {
  test('shows the column titles of the table', () => {
    render(<SubjectGroupTableSkeleton />);

    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Last Update' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Updated By' })).toBeInTheDocument();
  });

  test('draws enough subject rows under the header row to fill the page', () => {
    render(<SubjectGroupTableSkeleton />);

    expect(screen.getAllByRole('row')).toHaveLength(ROW_COUNT + 1);
  });

  test('passes other props to its element', () => {
    render(<SubjectGroupTableSkeleton className="body" data-testid="subjectGroupTableSkeleton" />);

    expect(screen.getByTestId('subjectGroupTableSkeleton')).toHaveClass('subjectGroupTable body');
  });
});
