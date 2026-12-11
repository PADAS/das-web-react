import { render, screen } from '../../../../test-utils';

import SubjectsTabSkeleton, { ROW_COUNT } from './';

describe('SideBar - SubjectsManager - SubjectsTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws a tab for each of the first four subject types and the Other tab', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getAllByTestId('subjectsTabSkeleton-tab')).toHaveLength(5);
  });

  test('draws the all subjects row and enough group rows to fill the tab, with two map buttons each', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT + 1);
    expect(screen.getAllByTestId('subjectsTabSkeleton-groupRow')).toHaveLength(ROW_COUNT);
    expect(screen.getAllByTestId('subjectsMapActionsSkeleton-button')).toHaveLength((ROW_COUNT + 1) * 2);
  });

  test('draws subject rows with three map buttons each when the list is ungrouped', () => {
    render(<SubjectsTabSkeleton isGrouped={false} />);

    expect(screen.queryByTestId('subjectsTabSkeleton-groupRow')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('subjectsTabSkeleton-subjectRow')).toHaveLength(ROW_COUNT);
    expect(screen.getAllByTestId('subjectsMapActionsSkeleton-button')).toHaveLength(2 + ROW_COUNT * 3);
  });

  test('passes other props to its element', () => {
    render(<SubjectsTabSkeleton data-loading="subjects" />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveAttribute('data-loading', 'subjects');
  });
});
