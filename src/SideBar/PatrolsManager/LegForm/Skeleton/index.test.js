import { render, screen } from '../../../../test-utils';

import LegFormSkeleton from './';

describe('SideBar - PatrolsManager - LegForm - Skeleton', () => {
  test('draws the static fields, the universal fields and the patrol type field', () => {
    render(<LegFormSkeleton />);

    expect(screen.getAllByTestId('formFieldsSkeleton')).toHaveLength(3);
    expect(screen.getAllByTestId('formFieldsSkeleton-field')).toHaveLength(11);
  });

  test('passes other props to its element', () => {
    render(<LegFormSkeleton data-testid="legFormSkeleton-wrapper" />);

    expect(screen.getByTestId('legFormSkeleton-wrapper'))
      .toContainElement(screen.getAllByTestId('formFieldsSkeleton')[0]);
  });
});
