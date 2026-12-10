import { render, screen } from '../test-utils';
import { setDisplayTimeZone } from '../utils/datetime';

import DailyReportModal from './';

jest.mock('../DataExportModal', () => {
  const MockDataExportModal = ({ children, params }) => <>
    <p>{`since ${params.since.toISOString()}`}</p>

    <p>{`before ${params.before.toISOString()}`}</p>

    {children}
  </>;

  return MockDataExportModal;
});
jest.mock('../DateRangeSelector', () => () => null);

describe('DailyReportModal', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-03-01T03:00:00.000Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
    setDisplayTimeZone(null);
  });

  test('ends the export at 18:00 today', () => {
    render(<DailyReportModal />);

    expect(screen.getByText('since 2026-02-28T18:00:00.000Z')).toBeInTheDocument();
    expect(screen.getByText('before 2026-03-01T18:00:00.000Z')).toBeInTheDocument();
  });

  test('ends the export at 18:00 today in the display time zone', () => {
    setDisplayTimeZone('America/Los_Angeles');

    render(<DailyReportModal />);

    expect(screen.getByText('since 2026-02-28T02:00:00.000Z')).toBeInTheDocument();
    expect(screen.getByText('before 2026-03-01T02:00:00.000Z')).toBeInTheDocument();
  });
});
