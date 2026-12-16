import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../utils/announcer';
import { render, screen } from '../test-utils';

import LoadingStatus from './';

describe('LoadingStatus', () => {
  const renderLoadingStatus = (props = {}) => render(<LoadingStatus label="Loading events" {...props} />);

  test('announces what is loading once the wait is long enough to notice', () => {
    renderLoadingStatus();

    expect(announce).toHaveBeenCalledWith('Loading events', { delay: LOADING_ANNOUNCEMENT_DELAY });
  });

  test('cancels the announcement once it is gone', () => {
    const cancelAnnouncement = jest.fn();
    announce.mockReturnValue(cancelAnnouncement);
    const { unmount } = renderLoadingStatus();

    unmount();

    expect(cancelAnnouncement).toHaveBeenCalledTimes(1);
  });

  test('keeps what is loading readable to screen readers browsing the page', () => {
    renderLoadingStatus();

    expect(screen.getByText('Loading events')).toHaveClass('sr-only');
  });

  test('is not a live region of its own, so it is not announced twice', () => {
    renderLoadingStatus();

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('shows the skeleton it is given', () => {
    renderLoadingStatus({ children: <p>Event skeleton</p> });

    expect(screen.getByText('Event skeleton')).toBeInTheDocument();
  });

  test('passes other props to its element', () => {
    renderLoadingStatus({ className: 'loader', 'data-testid': 'loadingStatus-wrapper' });

    expect(screen.getByTestId('loadingStatus-wrapper')).toHaveClass('loader');
  });
});
