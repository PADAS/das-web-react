import { persistReducer } from 'redux-persist';

import { resetGlobalState } from '../../reducers/global-resettable';

import otusUnreadThreadsReducer, {
  ADD_OTUS_UNREAD_THREAD,
  addOtusUnreadThread,
  CLEAR_OTUS_UNREAD_THREADS,
  clearOtusUnreadThreads,
  INITIAL_STATE,
  persistenceConfig,
} from './';

describe('Ducks - Otus unread threads', () => {
  test('starts with no unread threads', () => {
    expect(otusUnreadThreadsReducer(undefined, { type: 'UNKNOWN' })).toEqual({ threadIds: [] });
  });

  test('adds a thread once however many of its replies are unread', () => {
    const state = [addOtusUnreadThread('thread-1'), addOtusUnreadThread('thread-1'), addOtusUnreadThread('thread-2')]
      .reduce(otusUnreadThreadsReducer, INITIAL_STATE);

    expect(state).toEqual({ threadIds: ['thread-1', 'thread-2'] });
  });

  test('keeps the same state when a thread already unread is added again', () => {
    const state = { threadIds: ['thread-1'] };

    expect(otusUnreadThreadsReducer(state, addOtusUnreadThread('thread-1'))).toBe(state);
  });

  test('clears every unread thread', () => {
    expect(otusUnreadThreadsReducer({ threadIds: ['thread-1', 'thread-2'] }, clearOtusUnreadThreads()))
      .toEqual({ threadIds: [] });
  });

  test('clears every unread thread when the store is reset on sign out', () => {
    expect(otusUnreadThreadsReducer({ threadIds: ['thread-1'] }, resetGlobalState())).toEqual({ threadIds: [] });
  });

  test('adds and clears threads once wrapped for persistence', () => {
    const persistedReducer = persistReducer(persistenceConfig, otusUnreadThreadsReducer);

    const addedState = [{ type: 'UNKNOWN' }, addOtusUnreadThread('thread-1')].reduce(persistedReducer, undefined);

    expect(addedState.threadIds).toEqual(['thread-1']);
    expect(persistedReducer(addedState, clearOtusUnreadThreads()).threadIds).toEqual([]);
  });

  test('addOtusUnreadThread carries the thread id', () => {
    expect(addOtusUnreadThread('thread-1')).toEqual({ payload: 'thread-1', type: ADD_OTUS_UNREAD_THREAD });
  });

  test('clearOtusUnreadThreads carries nothing', () => {
    expect(clearOtusUnreadThreads()).toEqual({ type: CLEAR_OTUS_UNREAD_THREADS });
  });
});
