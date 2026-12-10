import { render, screen } from '../test-utils';
import { setSiteTimeZone } from '../utils/datetime';

import DateTime from './';

describe('DateTime', () => {
  beforeEach(() => {
    setSiteTimeZone('America/Los_Angeles');
  });

  afterEach(() => {
    setSiteTimeZone(null);
  });

  test('names the time zone when asked to', () => {
    render(<DateTime date="2026-12-05T02:00:00Z" showElapsed={false} showTimeZone />);

    expect(screen.getByText('05 Dec 26 02:00 UTC')).toBeInTheDocument();
  });

  test('leaves the time zone out by default', () => {
    render(<DateTime date="2026-12-05T02:00:00Z" showElapsed={false} />);

    expect(screen.queryByText(/UTC/)).not.toBeInTheDocument();
  });
});
