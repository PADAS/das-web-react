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

    expect(screen.getAllByTestId('messageListSkeleton-message')).toHaveLength(5);
  });

  test('stands in for a thread with groups of bubbles from alternating senders', () => {
    renderMessageListSkeleton();

    const senderGroups = screen.getAllByTestId('messageListSkeleton-senderGroup');

    expect(screen.getAllByTestId('messageListSkeleton-bubble')).toHaveLength(6);
    expect(senderGroups).toHaveLength(4);
    expect(senderGroups[0]).not.toHaveClass('outgoingMessage');
    expect(senderGroups[1]).toHaveClass('outgoingMessage');
    expect(senderGroups[2]).not.toHaveClass('outgoingMessage');
    expect(senderGroups[3]).toHaveClass('outgoingMessage');
  });

  test('puts the date dividers below their groups in a reverse thread', () => {
    renderMessageListSkeleton({ isReverse: true });

    const dividers = screen.getAllByTestId('messageListSkeleton-divider');

    expect(screen.getByTestId('messageListSkeleton')).toHaveClass('reverse');
    expect(dividers).toHaveLength(4);
    dividers.forEach((divider) => expect(divider).toHaveClass('reverse'));
  });
});
