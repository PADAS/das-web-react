import { render, screen } from '../../../../test-utils';

import AnalyzersTabSkeleton, { ROW_COUNT } from './';

describe('SideBar - MapLayersTab - AnalyzersTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<AnalyzersTabSkeleton />);

    expect(screen.getByTestId('analyzersTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws the all analyzers row above enough analyzer rows to fill the tallest screens', () => {
    render(<AnalyzersTabSkeleton />);

    expect(screen.getByTestId('analyzersTabSkeleton')).toHaveTextContent('All analyzers');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT);
  });

  test('passes other props to its element', () => {
    render(<AnalyzersTabSkeleton className="loader" />);

    expect(screen.getByTestId('analyzersTabSkeleton')).toHaveClass('loader');
  });
});
