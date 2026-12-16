import { MESSAGE_LIST_TYPES } from '../';
import { render, screen } from '../../test-utils';

import MessageListSkeleton from './';

describe('MessageList - MessageListSkeleton', () => {
  const renderMessageListSkeleton = (props = {}) => render(<MessageListSkeleton {...props} />);

  test('hides itself from assistive technologies', () => {
    renderMessageListSkeleton();

    expect(screen.getByTestId('messageListSkeleton')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('stands in for a summary with a row per message', () => {
    renderMessageListSkeleton({ type: MESSAGE_LIST_TYPES.SUMMARY });

    expect(screen.getByTestId('messageListSkeleton').querySelectorAll('.hasImage')).toHaveLength(5);
  });

  test('stands in for a thread with groups of bubbles from alternating senders', () => {
    renderMessageListSkeleton();

    expect(screen.getByTestId('messageListSkeleton').querySelectorAll('.bubble')).toHaveLength(6);
    expect(screen.getByTestId('messageListSkeleton').querySelectorAll('.outgoingMessage')).toHaveLength(2);
  });

  test('puts the date dividers below their groups in a reverse thread', () => {
    renderMessageListSkeleton({ isReverse: true });

    expect(screen.getByTestId('messageListSkeleton')).toHaveClass('reverse');
    expect(screen.getByTestId('messageListSkeleton').querySelectorAll('.dividerTitle.reverse')).toHaveLength(4);
  });
});
