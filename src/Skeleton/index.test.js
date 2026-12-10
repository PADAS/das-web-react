import { render, screen } from '../test-utils';

import Skeleton from './';

describe('Skeleton', () => {
  const renderSkeleton = (props) => render(<Skeleton data-testid="skeleton-shape" {...props} />);

  test('hides the shape from assistive technology', () => {
    renderSkeleton();

    expect(screen.getByTestId('skeleton-shape')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws a bar by default', () => {
    renderSkeleton();

    expect(screen.getByTestId('skeleton-shape')).toHaveClass('skeleton bar');
  });

  test('draws the shape asked for', () => {
    renderSkeleton({ shape: 'chip' });

    expect(screen.getByTestId('skeleton-shape')).toHaveClass('chip');
    expect(screen.getByTestId('skeleton-shape')).not.toHaveClass('bar');
  });

  test('adds the class name it is given', () => {
    renderSkeleton({ className: 'feedRowTitle' });

    expect(screen.getByTestId('skeleton-shape')).toHaveClass('skeleton bar feedRowTitle');
  });

  test('passes other props to its element', () => {
    renderSkeleton({ style: { width: '40%' } });

    expect(screen.getByTestId('skeleton-shape')).toHaveStyle({ width: '40%' });
  });
});
