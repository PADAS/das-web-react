import { Provider } from 'react-redux';
import { useNavigate } from 'react-router';
import userEvent from '@testing-library/user-event';

import { allSubjects } from '../selectors/subjects';
import { fetchAllMessages, fetchUnreadMessagesCount } from '../ducks/messaging';
import { mockStore } from '../__test-helpers/MockStore';
import { act, render, screen, waitFor } from '../test-utils';
import { announce } from '../utils/announcer';
import SocketProvider, { mockedSocket } from '../__test-helpers/MockSocketContext';

import MessageMenu from './MessageMenu';

jest.mock('../ducks/messaging', () => ({
  ...jest.requireActual('../ducks/messaging'),
  fetchAllMessages: jest.fn(),
  fetchUnreadMessagesCount: jest.fn(),
}));
jest.mock('../selectors/subjects', () => ({
  ...jest.requireActual('../selectors/subjects'),
  allSubjects: jest.fn(),
}));
jest.mock('../MessagesModal', () => {
  const { Link } = jest.requireActual('react-router');

  const MockMessagesModal = () => <Link to="/subjects/subject-id">Ranger 1</Link>;

  return MockMessagesModal;
});

const SUBJECTS_WITH_MESSAGING = [{ messaging: [{ type: 'inreach' }] }];

describe('MessageMenu', () => {
  let navigate;

  beforeEach(() => {
    allSubjects.mockImplementation(() => SUBJECTS_WITH_MESSAGING);
    fetchAllMessages.mockImplementation(() => Promise.resolve([]));
    fetchUnreadMessagesCount.mockImplementation(() => Promise.resolve({ data: { data: { count: 2 } } }));
  });

  const NavigateCapturer = () => {
    navigate = useNavigate();

    return null;
  };

  const renderMessageMenu = () => render(<Provider store={mockStore({})}>
    <SocketProvider>
      <MessageMenu />

      <NavigateCapturer />
    </SocketProvider>
  </Provider>);

  test('does not announce the unread messages it loads with', async () => {
    renderMessageMenu();

    await screen.findByRole('button', { name: 'Messages, 2 unread' });

    expect(announce).not.toHaveBeenCalled();
  });

  test('announces the unread count when a new message raises it', async () => {
    renderMessageMenu();
    await screen.findByRole('button', { name: 'Messages, 2 unread' });

    fetchUnreadMessagesCount.mockImplementation(() => Promise.resolve({ data: { data: { count: 3 } } }));
    act(() => mockedSocket.socketClient.emit('radio_message', { mid: 5 }));

    await waitFor(() => expect(announce).toHaveBeenCalledWith('Messages, 3 unread'));
  });

  test('closes once a link in it, such as a subject link, is followed', async () => {
    renderMessageMenu();

    await userEvent.click(await screen.findByRole('button', { name: 'Messages, 2 unread' }));

    expect(screen.getByRole('button', { name: 'Messages, 2 unread' })).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByRole('link', { name: 'Ranger 1' }));

    expect(screen.getByRole('button', { name: 'Messages, 2 unread' })).toHaveAttribute('aria-expanded', 'false');
  });

  test('stays open when the app navigates without a link in it, such as when Atlas moves the map', async () => {
    renderMessageMenu();

    await userEvent.click(await screen.findByRole('button', { name: 'Messages, 2 unread' }));
    act(() => navigate('/', { state: { camera: { zoom: 12 } } }));

    expect(screen.getByRole('button', { name: 'Messages, 2 unread' })).toHaveAttribute('aria-expanded', 'true');
  });
});
