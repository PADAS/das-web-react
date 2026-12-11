import { render, screen } from '../../../test-utils';

import GearTabSkeleton, { ROW_COUNT } from './';

describe('SideBar - GearTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<GearTabSkeleton />);

    expect(screen.getByTestId('gearTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws an open manufacturer holding enough gear rows to fill the tallest screens by default', () => {
    render(<GearTabSkeleton />);

    const [manufacturerList, gearList] = screen.getAllByRole('list', { hidden: true });

    expect(manufacturerList).toHaveClass('list');
    expect(gearList).toHaveClass('list itemList gearFlatList');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT + 1);
  });

  test('draws enough rows of the flat gear list to fill the tallest screens when the gear is not grouped', () => {
    render(<GearTabSkeleton isGrouped={false} />);

    expect(screen.getByRole('list', { hidden: true })).toHaveClass('flatCheckableList gearFlatList');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT);
  });

  test('passes other props to its element', () => {
    render(<GearTabSkeleton className="loader" />);

    expect(screen.getByTestId('gearTabSkeleton')).toHaveClass('loader');
  });
});
