import { Provider } from 'react-redux';

import { mockStore } from '../__test-helpers/MockStore';
import { render, screen } from '../test-utils';
import { setDisplayTimeZone } from '../utils/datetime';

import ReportsHeatmapLegend from './';

jest.mock('../HeatmapLegend', () => {
  const MockHeatmapLegend = ({ dayCount }) => <p>{`${dayCount} days`}</p>;

  return MockHeatmapLegend;
});
jest.mock('../selectors/events', () => {
  const mockReports = { features: [] };

  return {
    ...jest.requireActual('../selectors/events'),
    getMapEventSymbolPointsWithVirtualDate: () => mockReports,
  };
});

describe('ReportsHeatmapLegend', () => {
  let store;
  beforeEach(() => {
    store = {
      data: {
        eventFilter: {
          filter: { date_range: { lower: '2020-12-25T08:00:00.000Z', upper: '2021-01-01T03:00:00.000Z' } },
        },
      },
      view: {},
    };
  });

  afterEach(() => {
    setDisplayTimeZone(null);
  });

  const renderReportsHeatmapLegend = () => render(
    <Provider store={mockStore(store)}>
      <ReportsHeatmapLegend onClose={jest.fn()} />
    </Provider>
  );

  test('counts the days of the event filter range', () => {
    renderReportsHeatmapLegend();

    expect(screen.getByText('7 days')).toBeInTheDocument();
  });

  test('counts the days of the event filter range in the display time zone', () => {
    setDisplayTimeZone('America/Los_Angeles');

    renderReportsHeatmapLegend();

    expect(screen.getByText('6 days')).toBeInTheDocument();
  });
});
