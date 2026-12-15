import { render, screen } from '../../../../test-utils';

import SubjectsTabSkeleton from './';

describe('SideBar - SubjectsManager - SubjectsTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws a tab for each of the first four subject types', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getAllByTestId('subjectsTabSkeleton-tab')).toHaveLength(4);
  });

  test('draws eight tree rows with two map buttons each', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(8);
    expect(screen.getAllByTestId('subjectsMapActionsSkeleton-button')).toHaveLength(16);
  });

  test('passes other props to its element', () => {
    render(<SubjectsTabSkeleton data-loading="subjects" />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveAttribute('data-loading', 'subjects');
  });
});
