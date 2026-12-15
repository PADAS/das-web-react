import { render, screen } from '../../../../test-utils';

import AnalyzersTabSkeleton from './';

describe('SideBar - MapLayersTab - AnalyzersTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<AnalyzersTabSkeleton />);

    expect(screen.getByTestId('analyzersTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws the all analyzers row above six analyzer rows', () => {
    render(<AnalyzersTabSkeleton />);

    expect(screen.getByTestId('analyzersTabSkeleton')).toHaveTextContent('All analyzers');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(6);
  });

  test('passes other props to its element', () => {
    render(<AnalyzersTabSkeleton className="loader" />);

    expect(screen.getByTestId('analyzersTabSkeleton')).toHaveClass('loader');
  });
});
