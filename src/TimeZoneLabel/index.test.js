import { render, screen } from '../test-utils';
import { setDisplayTimeZone, setSiteTimeZone } from '../utils/datetime';

import TimeZoneLabel from './';

describe('TimeZoneLabel', () => {
  afterEach(() => {
    setDisplayTimeZone(null);
    setSiteTimeZone(null);
  });

  test('shows nothing when the site and the browser share a time zone', () => {
    setSiteTimeZone('UTC');

    const { container } = render(<TimeZoneLabel />);

    expect(container).toBeEmptyDOMElement();
  });

  test('names the zone the dates follow when the site zone differs', () => {
    setSiteTimeZone('America/Los_Angeles');
    setDisplayTimeZone('America/Los_Angeles');

    render(<TimeZoneLabel />);

    expect(screen.getByText('Los Angeles time')).toBeInTheDocument();
  });
});
