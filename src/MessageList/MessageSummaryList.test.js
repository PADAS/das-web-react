import { Provider } from 'react-redux';

import { act, render, screen, waitFor } from '../test-utils';
import { announce } from '../utils/announcer';
import { fetchAllMessages } from '../ducks/messaging';
import { mockedSocket } from '../__test-helpers/MockSocketContext';
import { mockStore } from '../__test-helpers/MockStore';
import { SocketContext } from '../withSocketConnection';

import MessageSummaryList from './MessageSummaryList';

jest.mock('../ducks/messaging', () => ({
  ...jest.requireActual('../ducks/messaging'),
  fetchAllMessages: jest.fn(),
}));
jest.mock('../store', () => ({ getState: () => ({ data: { subjectStore: mockSubjectStore } }) }));

const mockSubjectStore = {
  'radio-id': { id: 'radio-id', messaging: [{}], name: 'Radio 1' },
  'ranger-id': { id: 'ranger-id', messaging: [{}], name: 'Ranger 1' },
};

describe('MessageList - MessageSummaryList', () => {
  const RANGER = { content_type: 'observations.subject', id: 'ranger-id', name: 'Ranger 1' };
  const RADIO = { content_type: 'observations.subject', id: 'radio-id', name: 'Radio 1' };

  let resolveMessages;
  beforeEach(() => {
    fetchAllMessages.mockImplementation(() => new Promise((resolve) => {
      resolveMessages = resolve;
    }));
  });

  const store = { data: { subjectStore: mockSubjectStore }, view: { systemConfig: {} } };

  const renderMessageSummaryList = () => render(<Provider store={mockStore(store)}>
    <SocketContext.Provider value={mockedSocket}>
      <MessageSummaryList />
    </SocketContext.Provider>
  </Provider>);

  const buildMessage = (id, sender, text, messageTime) => ({
    id,
    message_time: messageTime,
    message_type: 'inbox',
    read: true,
    receiver: null,
    sender,
    text,
  });

  test('shows a skeleton of the list while the messages load', () => {
    renderMessageSummaryList();

    expect(screen.getByTestId('messageListSkeleton')).toBeInTheDocument();
    expect(screen.getByText('Loading messages')).toBeInTheDocument();
    expect(announce).toHaveBeenCalledWith('Loading messages', expect.any(Object));
  });

  test('replaces the skeleton with the messages once they load', async () => {
    renderMessageSummaryList();

    await act(async () => resolveMessages([buildMessage('1', RANGER, 'All clear', '2026-12-01T10:00:00Z')]));

    expect(screen.queryByTestId('messageListSkeleton')).not.toBeInTheDocument();
    expect(screen.getByText('All clear')).toBeInTheDocument();
  });

  test('replaces the skeleton with the empty message when the messages fail to load', async () => {
    fetchAllMessages.mockImplementation(() => Promise.reject(new Error('Network error')));
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    renderMessageSummaryList();

    expect(await screen.findByText('No messages to display.')).toBeInTheDocument();
    expect(screen.queryByTestId('messageListSkeleton')).not.toBeInTheDocument();
  });

  test('keeps only the newest message of a subject when a newer one arrives', async () => {
    renderMessageSummaryList();
    await act(async () => resolveMessages([
      buildMessage('1', RANGER, 'All clear', '2026-12-01T10:00:00Z'),
      buildMessage('2', RADIO, 'On my way', '2026-12-01T09:00:00Z'),
    ]));

    act(() => mockedSocket.socketClient.emit('radio_message', {
      data: buildMessage('3', RANGER, 'Need backup', '2026-12-01T11:00:00Z'),
    }));

    await waitFor(() => expect(screen.getByText('Need backup')).toBeInTheDocument());
    expect(screen.queryByText('All clear')).not.toBeInTheDocument();
    expect(screen.getByText('On my way')).toBeInTheDocument();
  });
});
