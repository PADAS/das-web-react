import { render, screen } from '../../test-utils';

import FeedTableSkeleton, { COLUMN_KINDS, EVENTS_TABLE_COLUMNS, PATROLS_TABLE_COLUMNS, ROW_COUNT } from './';

describe('FeedTable - FeedTableSkeleton', () => {
  test('draws a header above enough rows to fill the tallest screens', () => {
    render(<FeedTableSkeleton />);

    expect(screen.getByTestId('feedTableSkeleton-header')).toBeInTheDocument();
    expect(screen.getAllByTestId('feedTableSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('leaves the header out when the grid already shows its own', () => {
    render(<FeedTableSkeleton hasHeader={false} />);

    expect(screen.queryByTestId('feedTableSkeleton-header')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('feedTableSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('lays the events table columns out by default', () => {
    render(<FeedTableSkeleton />);

    expect(screen.getByTestId('feedTableSkeleton-header').children).toHaveLength(EVENTS_TABLE_COLUMNS.length);
    expect(screen.getAllByTestId('feedTableSkeleton-row')[0].children).toHaveLength(EVENTS_TABLE_COLUMNS.length);
  });

  test('lays out the columns it is given at their widths, the one without a width filling the rest', () => {
    render(<FeedTableSkeleton columns={PATROLS_TABLE_COLUMNS} />);

    const cells = [...screen.getAllByTestId('feedTableSkeleton-row')[0].children];

    expect(cells).toHaveLength(PATROLS_TABLE_COLUMNS.length);
    expect(cells[0]).toHaveClass('fillingCell');
    expect(cells[1]).toHaveStyle({ width: '100px' });
  });

  test('draws a checkbox in the title cells only when the rows are selectable', () => {
    const { rerender } = render(<FeedTableSkeleton columns={[{ isSelectable: true, kind: COLUMN_KINDS.TITLE }]} />);

    expect(screen.getAllByTestId('feedTableSkeleton-row')[0].querySelector('.checkbox')).toBeInTheDocument();

    rerender(<FeedTableSkeleton columns={[{ isSelectable: false, kind: COLUMN_KINDS.TITLE }]} />);

    expect(screen.getAllByTestId('feedTableSkeleton-row')[0].querySelector('.checkbox')).not.toBeInTheDocument();
  });

  test('draws a drag handle in the header of every column but the title', () => {
    render(<FeedTableSkeleton />);

    expect(screen.getByTestId('feedTableSkeleton-header').querySelectorAll('.dragHandle'))
      .toHaveLength(EVENTS_TABLE_COLUMNS.length - 1);
  });

  test('passes other props to its element', () => {
    render(<FeedTableSkeleton title="Events" />);

    expect(screen.getByTestId('feedTableSkeleton')).toHaveAttribute('title', 'Events');
  });
});
