import { render, screen } from '../../../../../test-utils';

import LinksSkeleton, { ROW_COUNT } from './';

describe('SideBar - SubjectsManager - SubjectOverview - Links - Skeleton', () => {
  test('draws enough link rows to fill the tab', () => {
    render(<LinksSkeleton />);

    expect(screen.getAllByTestId('linksSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('styles the label of each row as the row does, so it moves after the date on small layouts', () => {
    render(<LinksSkeleton />);

    screen.getAllByTestId('linksSkeleton-row').forEach((row) => {
      expect(row.querySelector('.metaGroup').firstElementChild).toHaveClass('label');
    });
  });

  test('passes other props to its element', () => {
    render(<LinksSkeleton aria-hidden="true" className="list" />);

    expect(screen.getByTestId('linksSkeleton')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('linksSkeleton')).toHaveClass('linksSkeleton list');
  });
});
