import { render, screen } from '../../../../test-utils';

import EventListSkeleton from './';

describe('SideBar - EventsManager - EventsFeed - EventListSkeleton', () => {
  test('draws a page of event rows', () => {
    render(<EventListSkeleton />);

    expect(screen.getAllByTestId('eventListSkeleton-row')).toHaveLength(8);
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
