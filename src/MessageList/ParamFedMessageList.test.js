import { Provider } from 'react-redux';

import { act, render, screen } from '../test-utils';
import { announce } from '../utils/announcer';
import { bulkReadMessages, fetchMessages } from '../ducks/messaging';
import { mockedSocket } from '../__test-helpers/MockSocketContext';
import { mockStore } from '../__test-helpers/MockStore';
import { SocketContext } from '../withSocketConnection';

import ParamFedMessageList from './ParamFedMessageList';

jest.mock('../ducks/messaging', () => ({
  ...jest.requireActual('../ducks/messaging'),
  bulkReadMessages: jest.fn(),
  fetchMessages: jest.fn(),
}));
jest.mock('../store', () => ({ getState: () => ({ data: { subjectStore: mockSubjectStore } }) }));

const mockSubjectStore = { 'ranger-id': { id: 'ranger-id', messaging: [{}], name: 'Ranger 1' } };

describe('MessageList - ParamFedMessageList', () => {
  const MESSAGES = [{
    id: 'message-id',
    message_time: '2026-12-01T10:00:00Z',
    message_type: 'inbox',
    read: true,
    receiver: null,
    sender: { content_type: 'observations.subject', id: 'ranger-id', name: 'Ranger 1' },
    text: 'All clear',
  }];

  let resolveMessages;
  beforeEach(() => {
    bulkReadMessages.mockImplementation(() => Promise.resolve());
    fetchMessages.mockImplementation(() => new Promise((resolve) => {
      resolveMessages = resolve;
    }));
  });

  const store = { data: { subjectStore: mockSubjectStore }, view: { systemConfig: {} } };

  const renderParamFedMessageList = (props = {}) => render(<Provider store={mockStore(store)}>
    <SocketContext.Provider value={mockedSocket}>
      <ParamFedMessageList params={{ subject_id: 'ranger-id' }} {...props} />
    </SocketContext.Provider>
  </Provider>);

  const resolveWithMessages = () => act(async () => resolveMessages({ data: { data: { results: MESSAGES } } }));

  test('shows a skeleton of the thread while its messages load', () => {
    renderParamFedMessageList();

    expect(screen.getByTestId('messageListSkeleton')).toBeInTheDocument();
    expect(screen.getByText('Loading messages')).toBeInTheDocument();
    expect(announce).toHaveBeenCalledWith('Loading messages', expect.any(Object));
  });

  test('replaces the skeleton with the messages once they load', async () => {
    renderParamFedMessageList();

    await resolveWithMessages();

    expect(screen.queryByTestId('messageListSkeleton')).not.toBeInTheDocument();
    expect(screen.getByText('All clear')).toBeInTheDocument();
  });

  test('scrolls a reverse thread to its newest message as soon as it loads', async () => {
    jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(480);

    renderParamFedMessageList({ isReverse: true });
    await resolveWithMessages();

    expect(screen.getAllByRole('list')[0].parentElement.scrollTop).toBe(480);
  });

  test('shows no skeleton without a thread to load', () => {
    renderParamFedMessageList({ params: null });

    expect(screen.queryByTestId('messageListSkeleton')).not.toBeInTheDocument();
    expect(fetchMessages).not.toHaveBeenCalled();
  });
});
