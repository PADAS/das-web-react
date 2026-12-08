import { render, screen } from '../../test-utils';

import LinkTargetListSkeleton from './';

describe('LinkEventModal - LinkTargetListSkeleton', () => {
  test('draws a page of link targets', () => {
    render(<LinkTargetListSkeleton />);

    expect(screen.getAllByTestId('linkTargetListSkeleton-row')).toHaveLength(6);
  });

  test('gives each link target a placeholder for its Add button', () => {
    render(<LinkTargetListSkeleton />);

    expect(screen.getAllByTestId('linkTargetListSkeleton-addButton')).toHaveLength(6);
  });

  test('passes other props to its element', () => {
    render(<LinkTargetListSkeleton title="Incidents" />);

    expect(screen.getByTestId('linkTargetListSkeleton')).toHaveAttribute('title', 'Incidents');
  });
});
