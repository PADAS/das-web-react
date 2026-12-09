import { render, screen } from '../../../../test-utils';

import SubjectListFiltersSkeleton from './';

describe('SideBar - SubjectsManager - SubjectListFilters - Skeleton', () => {
  test('adds the class name it is given', () => {
    render(<SubjectListFiltersSkeleton className="filters" data-testid="subjectListFiltersSkeleton" />);

    expect(screen.getByTestId('subjectListFiltersSkeleton')).toHaveClass('subjectListFilters filters');
  });

  test('passes other props to its element', () => {
    render(<SubjectListFiltersSkeleton aria-hidden="true" data-testid="subjectListFiltersSkeleton" />);

    expect(screen.getByTestId('subjectListFiltersSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });
});
