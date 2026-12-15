import { render, screen } from '../../../test-utils';

import OtusTabSkeleton from './';

describe('SideBar - OtusTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<OtusTabSkeleton />);

    expect(screen.getByTestId('otusTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('adds the class name it is given', () => {
    render(<OtusTabSkeleton className="frameLoader" />);

    expect(screen.getByTestId('otusTabSkeleton')).toHaveClass('otusTabSkeleton frameLoader');
  });

  test('passes other props to its element', () => {
    render(<OtusTabSkeleton data-loading="atlas" />);

    expect(screen.getByTestId('otusTabSkeleton')).toHaveAttribute('data-loading', 'atlas');
  });
});
