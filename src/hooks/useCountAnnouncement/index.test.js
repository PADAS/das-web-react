import { renderHook } from '@testing-library/react';

import { announce } from '../../utils/announcer';

import useCountAnnouncement from './';

describe('useCountAnnouncement', () => {
  const renderUseCountAnnouncement = (initialProps) => renderHook(
    ({ count, isActive, message }) => useCountAnnouncement(count, message, { isActive }),
    { initialProps: { count: 0, isActive: true, message: '', ...initialProps } }
  );

  test('announces nothing for the count it starts with', () => {
    renderUseCountAnnouncement({ count: 2, message: 'Atlas, 2 unread conversations' });

    expect(announce).not.toHaveBeenCalled();
  });

  test('announces the message politely when the count goes up', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 1, message: 'Atlas, 1 unread conversation' });

    rerender({ count: 2, isActive: true, message: 'Atlas, 2 unread conversations' });

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Atlas, 2 unread conversations');
  });

  test('announces nothing when the count goes down', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 2, message: 'Atlas, 2 unread conversations' });

    rerender({ count: 1, isActive: true, message: 'Atlas, 1 unread conversation' });

    expect(announce).not.toHaveBeenCalled();
  });

  test('announces the same message again when the count rises back to it', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 0 });
    rerender({ count: 1, isActive: true, message: 'Atlas, 1 unread conversation' });
    rerender({ count: 0, isActive: true, message: '' });

    rerender({ count: 1, isActive: true, message: 'Atlas, 1 unread conversation' });

    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith('Atlas, 1 unread conversation');
  });

  test('announces nothing when only the message changes', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 1, message: 'Atlas, 1 unread conversation' });

    rerender({ count: 1, isActive: true, message: 'Atlas, 1 conversación sin leer' });

    expect(announce).not.toHaveBeenCalled();
  });

  test('announces nothing for the count it gets once active', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 0, isActive: false });

    rerender({ count: 3, isActive: true, message: 'Messages, 3 unread' });

    expect(announce).not.toHaveBeenCalled();
  });

  test('announces a rise after it becomes active', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 0, isActive: false });
    rerender({ count: 3, isActive: true, message: 'Messages, 3 unread' });

    rerender({ count: 4, isActive: true, message: 'Messages, 4 unread' });

    expect(announce).toHaveBeenCalledWith('Messages, 4 unread');
  });

  test('replaces the message of a count that rises again before it is read', () => {
    const cancelAnnouncement = jest.fn();
    announce.mockReturnValue(cancelAnnouncement);
    const { rerender } = renderUseCountAnnouncement({ count: 1, message: 'Messages, 1 unread' });
    rerender({ count: 2, isActive: true, message: 'Messages, 2 unread' });

    rerender({ count: 3, isActive: true, message: 'Messages, 3 unread' });

    expect(cancelAnnouncement).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenLastCalledWith('Messages, 3 unread');
  });

  test('forgets the count while inactive', () => {
    const { rerender } = renderUseCountAnnouncement({ count: 1, message: 'Events, 1 updated' });
    rerender({ count: 1, isActive: false, message: 'Events, 1 updated' });

    rerender({ count: 2, isActive: true, message: 'Events, 2 updated' });

    expect(announce).not.toHaveBeenCalled();
  });
});
