import { render, screen } from '../test-utils';

import CountAnnouncer from './';

describe('CountAnnouncer', () => {
  const renderCountAnnouncer = (props = {}) => render(<CountAnnouncer count={0} message="" {...props} />);

  test('announces nothing for the count it starts with', () => {
    renderCountAnnouncer({ count: 2, message: 'Atlas, 2 unread conversations' });

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('announces the message when the count goes up', () => {
    const { rerender } = renderCountAnnouncer({ count: 1, message: 'Atlas, 1 unread conversation' });

    rerender(<CountAnnouncer count={2} message="Atlas, 2 unread conversations" />);

    expect(screen.getByRole('status')).toHaveTextContent('Atlas, 2 unread conversations');
  });

  test('clears the announcement when the count goes down', () => {
    const { rerender } = renderCountAnnouncer({ count: 0 });
    rerender(<CountAnnouncer count={1} message="Atlas, 1 unread conversation" />);

    rerender(<CountAnnouncer count={0} message="" />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('announces the same message again when the count rises back to it', () => {
    const { rerender } = renderCountAnnouncer({ count: 0 });
    rerender(<CountAnnouncer count={1} message="Atlas, 1 unread conversation" />);
    rerender(<CountAnnouncer count={0} message="" />);

    rerender(<CountAnnouncer count={1} message="Atlas, 1 unread conversation" />);

    expect(screen.getByRole('status')).toHaveTextContent('Atlas, 1 unread conversation');
  });

  test('announces nothing for the count it loads with', () => {
    const { rerender } = renderCountAnnouncer({ count: 0, isLoaded: false });

    rerender(<CountAnnouncer count={3} isLoaded message="Messages, 3 unread" />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('announces a rise after the count has loaded', () => {
    const { rerender } = renderCountAnnouncer({ count: 0, isLoaded: false });
    rerender(<CountAnnouncer count={3} isLoaded message="Messages, 3 unread" />);

    rerender(<CountAnnouncer count={4} isLoaded message="Messages, 4 unread" />);

    expect(screen.getByRole('status')).toHaveTextContent('Messages, 4 unread');
  });

  test('stays out of sight', () => {
    renderCountAnnouncer();

    expect(screen.getByRole('status')).toHaveClass('sr-only');
  });
});
