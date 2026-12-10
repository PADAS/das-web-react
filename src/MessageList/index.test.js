import { render, screen } from '../test-utils';
import { setDisplayTimeZone } from '../utils/datetime';

import MessageList from './';

jest.mock('./MessageListItem', () => () => null);

describe('MessageList', () => {
  const messages = [
    { id: 'message-1', message_time: '2026-02-28T20:00:00Z' },
    { id: 'message-2', message_time: '2026-02-28T06:00:00Z' },
    { id: 'message-3', message_time: '2026-02-27T06:00:00Z' },
  ];

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-03-01T03:00:00Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
    setDisplayTimeZone(null);
  });

  test('groups the messages by the day they were sent on', () => {
    render(<MessageList messages={messages} />);

    const headings = screen.getAllByRole('heading');

    expect(headings).toHaveLength(2);
    expect(headings[0]).toHaveTextContent('yesterday');
    expect(headings[1]).toHaveTextContent('27 Feb 26');
  });

  test('groups the messages by the day they were sent on in the display time zone', () => {
    setDisplayTimeZone('America/Los_Angeles');

    render(<MessageList messages={messages} />);

    const headings = screen.getAllByRole('heading');

    expect(headings).toHaveLength(3);
    expect(headings[0]).toHaveTextContent('today');
    expect(headings[1]).toHaveTextContent('yesterday');
    expect(headings[2]).toHaveTextContent('26 Feb 26');
  });
});
