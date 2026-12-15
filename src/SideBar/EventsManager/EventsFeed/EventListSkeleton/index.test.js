import { render, screen } from '../../../../test-utils';

import EventListSkeleton, { ROW_COUNT } from './';

describe('SideBar - EventsManager - EventsFeed - EventListSkeleton', () => {
  test('draws enough event rows to fill the tallest screens', () => {
    render(<EventListSkeleton />);

    expect(screen.getAllByTestId('eventListSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('lays each row out on the event row grid', () => {
    render(<EventListSkeleton />);

    screen.getAllByTestId('eventListSkeleton-row').forEach((row) => {
      expect(row).toHaveClass('eventRow');
    });
  });

  test('passes other props to its element', () => {
    render(<EventListSkeleton title="Events" />);

    expect(screen.getByTestId('eventListSkeleton')).toHaveAttribute('title', 'Events');
  });
});
