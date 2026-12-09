import { render, screen } from '../../../../test-utils';

import SubjectsMapActionsSkeleton from './';

describe('SideBar - SubjectsManager - SubjectsMapActions - Skeleton', () => {
  test('draws three buttons by default', () => {
    render(<SubjectsMapActionsSkeleton />);

    expect(screen.getAllByTestId('subjectsMapActionsSkeleton-button')).toHaveLength(3);
  });

  test('draws the number of buttons asked for', () => {
    render(<SubjectsMapActionsSkeleton buttonCount={2} />);

    expect(screen.getAllByTestId('subjectsMapActionsSkeleton-button')).toHaveLength(2);
  });

  test('passes other props to its element', () => {
    render(<SubjectsMapActionsSkeleton className="rowActions" data-testid="subjectsMapActionsSkeleton" />);

    expect(screen.getByTestId('subjectsMapActionsSkeleton')).toHaveClass('subjectsMapActions rowActions');
  });
});
