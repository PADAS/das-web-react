import { render, screen } from '../../../../test-utils';

import SubjectsTabSkeleton, { ROW_COUNT } from './';

describe('SideBar - MapLayersTab - SubjectsTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws enough subject group rows to fill the tallest screens by default', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('list');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT);
  });

  test('draws enough rows of the flat subject list to fill the tallest screens when the subjects are not grouped', () => {
    render(<SubjectsTabSkeleton isGrouped={false} />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('flatCheckableList');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT);
  });

  test('passes other props to its element', () => {
    render(<SubjectsTabSkeleton className="loader" />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveClass('loader');
  });
});
