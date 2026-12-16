import { render, screen } from '../../../../test-utils';

import FeaturesTabSkeleton, { ROW_COUNT } from './';

describe('SideBar - MapLayersTab - FeaturesTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<FeaturesTabSkeleton />);

    expect(screen.getByTestId('featuresTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws the all features row above enough feature set rows to fill the tallest screens', () => {
    render(<FeaturesTabSkeleton />);

    expect(screen.getByTestId('featuresTabSkeleton')).toHaveTextContent('All features');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(ROW_COUNT);
  });

  test('passes other props to its element', () => {
    render(<FeaturesTabSkeleton className="loader" />);

    expect(screen.getByTestId('featuresTabSkeleton')).toHaveClass('loader');
  });
});
