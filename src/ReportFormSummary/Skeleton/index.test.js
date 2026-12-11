import { render, screen } from '../../test-utils';

import ReportFormSummarySkeleton from './';

describe('ReportFormSummary - Skeleton', () => {
  test('draws the event type and reported by fields above the fields of the event type form', () => {
    render(<ReportFormSummarySkeleton />);

    expect(screen.getAllByTestId('reportFormSummarySkeleton-schemaField')).toHaveLength(4);
  });

  test('passes other props to its element', () => {
    render(<ReportFormSummarySkeleton aria-hidden="true" className="summary" />);

    expect(screen.getByTestId('reportFormSummarySkeleton')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('reportFormSummarySkeleton')).toHaveClass('reportFormSummarySkeleton summary');
  });
});
