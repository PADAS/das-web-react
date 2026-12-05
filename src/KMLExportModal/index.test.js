import { render, screen } from '../test-utils';
import { setDisplayTimeZone } from '../utils/datetime';

import KMLExportModal from './';

jest.mock('../DataExportModal', () => {
  const MockDataExportModal = ({ children, params }) => <>
    <p>{`start ${params.start.toISOString()}`}</p>

    <p>{`end ${params.end.toISOString()}`}</p>

    {children}
  </>;

  return MockDataExportModal;
});
jest.mock('../DateRangeSelector', () => () => null);

describe('KMLExportModal', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-03-01T03:00:00.000Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
    setDisplayTimeZone(null);
  });

  test('ends the export at 18:00 today', () => {
    render(<KMLExportModal />);

    expect(screen.getByText('start 2026-02-15T18:00:00.000Z')).toBeInTheDocument();
    expect(screen.getByText('end 2026-03-01T18:00:00.000Z')).toBeInTheDocument();
  });

  test('ends the export at 18:00 today in the display time zone', () => {
    setDisplayTimeZone('America/Los_Angeles');

    render(<KMLExportModal />);

    expect(screen.getByText('start 2026-02-15T02:00:00.000Z')).toBeInTheDocument();
    expect(screen.getByText('end 2026-03-01T02:00:00.000Z')).toBeInTheDocument();
  });
});
