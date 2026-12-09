import { render, screen } from '../../../../test-utils';

import AllSubjectsTabSkeleton from './';

describe('SideBar - MapLayersTab - AllSubjectsTab - Skeleton', () => {
  test('hides its placeholders from assistive technology', () => {
    render(<AllSubjectsTabSkeleton />);

    expect(screen.getByTestId('allSubjectsTabSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws the title of the all subjects row', () => {
    render(<AllSubjectsTabSkeleton />);

    expect(screen.getByRole('heading', { hidden: true, name: 'Subjects' })).toBeInTheDocument();
  });

  test('passes other props to its element', () => {
    render(<AllSubjectsTabSkeleton data-loading="subjects" />);

    expect(screen.getByTestId('allSubjectsTabSkeleton')).toHaveAttribute('data-loading', 'subjects');
  });
});
