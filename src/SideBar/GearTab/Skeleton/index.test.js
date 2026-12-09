import { render, screen } from '../../../test-utils';

import GearTabSkeleton from './';

describe('SideBar - GearTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<GearTabSkeleton />);

    expect(screen.getByTestId('gearTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws eight manufacturer rows by default', () => {
    render(<GearTabSkeleton />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('list');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(8);
  });

  test('draws eight rows of the flat gear list when the gear is not grouped', () => {
    render(<GearTabSkeleton isGrouped={false} />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('flatCheckableList gearFlatList');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(8);
  });

  test('passes other props to its element', () => {
    render(<GearTabSkeleton className="loader" />);

    expect(screen.getByTestId('gearTabSkeleton')).toHaveClass('loader');
  });
});
