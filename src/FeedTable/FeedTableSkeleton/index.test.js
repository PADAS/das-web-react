import { render, screen } from '../../test-utils';

import FeedTableSkeleton from './';

describe('FeedTable - FeedTableSkeleton', () => {
  test('draws a header above a page of rows', () => {
    render(<FeedTableSkeleton />);

    expect(screen.getByTestId('feedTableSkeleton-header')).toBeInTheDocument();
    expect(screen.getAllByTestId('feedTableSkeleton-row')).toHaveLength(8);
  });

  test('leaves the header out when the grid already shows its own', () => {
    render(<FeedTableSkeleton hasHeader={false} />);

    expect(screen.queryByTestId('feedTableSkeleton-header')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('feedTableSkeleton-row')).toHaveLength(8);
  });

  test('passes other props to its element', () => {
    render(<FeedTableSkeleton title="Events" />);

    expect(screen.getByTestId('feedTableSkeleton')).toHaveAttribute('title', 'Events');
  });
});
