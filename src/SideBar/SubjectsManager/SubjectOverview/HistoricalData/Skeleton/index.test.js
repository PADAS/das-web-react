import { SUBJECT_OBSERVATIONS_PAGE_SIZE } from '../../../../../ducks/observations';
import { render, screen } from '../../../../../test-utils';

import HistoricalDataSkeleton from './';

describe('SideBar - SubjectsManager - SubjectOverview - HistoricalData - Skeleton', () => {
  test('shows the column titles every subject has', () => {
    render(<HistoricalDataSkeleton />);

    expect(screen.getByRole('columnheader', { name: 'Observed By' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Time' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Location' })).toBeInTheDocument();
  });

  test('does not show the location column when the subject has no positions to show', () => {
    render(<HistoricalDataSkeleton hasLocationColumn={false} />);

    expect(screen.queryByRole('columnheader', { name: 'Location' })).not.toBeInTheDocument();
  });

  test('draws a full page of observation rows under the header row', () => {
    render(<HistoricalDataSkeleton />);

    expect(screen.getAllByRole('row')).toHaveLength(SUBJECT_OBSERVATIONS_PAGE_SIZE + 1);
  });

  test('passes other props to its element', () => {
    render(<HistoricalDataSkeleton aria-hidden="true" className="body" />);

    expect(screen.getByTestId('historicalDataSkeleton')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('historicalDataSkeleton')).toHaveClass('historicalDataSkeleton body');
  });
});
