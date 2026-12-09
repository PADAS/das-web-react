import { render, screen } from '../../../../test-utils';

import SubjectsTabSkeleton from './';

describe('SideBar - MapLayersTab - SubjectsTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws eight subject group rows by default', () => {
    render(<SubjectsTabSkeleton />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('list');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(8);
  });

  test('draws eight rows of the flat subject list when the subjects are not grouped', () => {
    render(<SubjectsTabSkeleton isGrouped={false} />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('flatCheckableList');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(8);
  });

  test('passes other props to its element', () => {
    render(<SubjectsTabSkeleton className="loader" />);

    expect(screen.getByTestId('subjectsTabSkeleton')).toHaveClass('loader');
  });
});
