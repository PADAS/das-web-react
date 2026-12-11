import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';

import MessageSummaryListItem from './MessageSummaryListItem';

describe('MessageList - MessageSummaryListItem', () => {
  const message = {
    id: 'message-id',
    message_time: '2026-12-01T10:00:00Z',
    message_type: 'inbox',
    read: true,
    sender: { id: 'ranger-id', name: 'Ranger 1' },
    text: 'All clear',
  };
  const store = {
    data: { subjectStore: { 'ranger-id': { id: 'ranger-id', name: 'Ranger 1' } } },
    view: {
      systemConfig: {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      },
    },
  };

  let onClick;
  beforeEach(() => {
    onClick = jest.fn();
  });

  const renderMessageSummaryListItem = () => render(<Provider store={mockStore(store)}>
    <ul><MessageSummaryListItem messageGroup={[message]} onClick={onClick} /></ul>
  </Provider>);

  test('links the subject of the message to its page', () => {
    renderMessageSummaryListItem();

    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/ranger-id');
  });

  test('opens the thread from the message', async () => {
    renderMessageSummaryListItem();

    await userEvent.click(screen.getByText('All clear'));

    expect(onClick).toHaveBeenCalledWith(message);
  });

  test('opens the subject page rather than the thread from the subject link', async () => {
    renderMessageSummaryListItem();

    await userEvent.click(screen.getByRole('link', { name: 'Ranger 1' }));

    expect(onClick).not.toHaveBeenCalled();
  });
});
