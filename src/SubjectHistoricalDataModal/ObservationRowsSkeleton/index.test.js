import { render, screen, within } from '../../test-utils';

import ObservationRowsSkeleton from './';

describe('SubjectHistoricalDataModal - ObservationRowsSkeleton', () => {
  const renderObservationRowsSkeleton = (props) => render(<table>
    <ObservationRowsSkeleton observationProperties={[]} rowCount={3} subjectIsStatic={false} {...props} />
  </table>);

  test('draws the requested number of rows', () => {
    renderObservationRowsSkeleton({ rowCount: 7 });

    expect(screen.getAllByTestId('observationRowsSkeleton-row')).toHaveLength(7);
  });

  test('draws a date and a location cell per row when no reading columns are known', () => {
    renderObservationRowsSkeleton();

    expect(within(screen.getAllByTestId('observationRowsSkeleton-row')[0]).getAllByRole('cell', { hidden: true }))
      .toHaveLength(2);
  });

  test('draws a cell for each reading column', () => {
    renderObservationRowsSkeleton({ observationProperties: ['battery', 'speed'] });

    expect(within(screen.getAllByTestId('observationRowsSkeleton-row')[0]).getAllByRole('cell', { hidden: true }))
      .toHaveLength(4);
  });

  test('does not draw the location cell for a static subject', () => {
    renderObservationRowsSkeleton({ subjectIsStatic: true });

    expect(within(screen.getAllByTestId('observationRowsSkeleton-row')[0]).getAllByRole('cell', { hidden: true }))
      .toHaveLength(1);
  });

  test('hides its rows from assistive technologies', () => {
    renderObservationRowsSkeleton();

    expect(screen.getByTestId('observationRowsSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });
});
