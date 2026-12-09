import { render, screen } from '../../../../test-utils';

import FeaturesTabSkeleton from './';

describe('SideBar - MapLayersTab - FeaturesTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<FeaturesTabSkeleton />);

    expect(screen.getByTestId('featuresTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws the all features row above six feature set rows', () => {
    render(<FeaturesTabSkeleton />);

    expect(screen.getByTestId('featuresTabSkeleton')).toHaveTextContent('All features');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(6);
  });

  test('passes other props to its element', () => {
    render(<FeaturesTabSkeleton className="loader" />);

    expect(screen.getByTestId('featuresTabSkeleton')).toHaveClass('loader');
  });
});
