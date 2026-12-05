import { createStore } from 'redux';
import { persistReducer, persistStore } from 'redux-persist';

import { resetGlobalState } from '../../reducers/global-resettable';

import otusUnreadThreadsReducer, {
  ADD_OTUS_UNREAD_THREAD,
  addOtusUnreadThread,
  CLEAR_OTUS_UNREAD_THREADS,
  clearOtusUnreadThreads,
  INITIAL_STATE,
  persistenceConfig,
} from './';

// Stands in for local storage, so a second store started on it sees what the first one saved, as after a reload.
const createMemoryStorage = () => {
  const items = {};

  return {
    getItem: async (key) => items[key] ?? null,
    removeItem: async (key) => { delete items[key]; },
    setItem: async (key, value) => { items[key] = value; },
  };
};

const startPersistedStore = async (storage) => {
  const store = createStore(persistReducer({ ...persistenceConfig, storage }, otusUnreadThreadsReducer));
  const persistor = persistStore(store);

  await new Promise((resolve) => {
    const unsubscribe = persistor.subscribe(() => {
      if (persistor.getState().bootstrapped) {
        unsubscribe();
        resolve();
      }
    });
  });

  return { persistor, store };
};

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

  describe('across a reload', () => {
    let storage;
    beforeEach(() => {
      storage = createMemoryStorage();
    });

    test('keeps the unread threads', async () => {
      const { persistor, store } = await startPersistedStore(storage);
      store.dispatch(addOtusUnreadThread('thread-1'));
      store.dispatch(addOtusUnreadThread('thread-2'));
      await persistor.flush();

      const { store: reloadedStore } = await startPersistedStore(storage);

      expect(reloadedStore.getState().threadIds).toEqual(['thread-1', 'thread-2']);
    });

    test('keeps the threads cleared once they were cleared', async () => {
      const { persistor, store } = await startPersistedStore(storage);
      store.dispatch(addOtusUnreadThread('thread-1'));
      await persistor.flush();
      store.dispatch(clearOtusUnreadThreads());
      await persistor.flush();

      const { store: reloadedStore } = await startPersistedStore(storage);

      expect(reloadedStore.getState().threadIds).toEqual([]);
    });

    test('keeps the threads cleared once the store was reset on sign out', async () => {
      const { persistor, store } = await startPersistedStore(storage);
      store.dispatch(addOtusUnreadThread('thread-1'));
      await persistor.flush();
      store.dispatch(resetGlobalState());
      await persistor.flush();

      const { store: reloadedStore } = await startPersistedStore(storage);

      expect(reloadedStore.getState().threadIds).toEqual([]);
      expect(INITIAL_STATE).toEqual({ threadIds: [] });
    });
  });

  test('addOtusUnreadThread carries the thread id', () => {
    expect(addOtusUnreadThread('thread-1')).toEqual({ payload: 'thread-1', type: ADD_OTUS_UNREAD_THREAD });
  });

  test('clearOtusUnreadThreads carries nothing', () => {
    expect(clearOtusUnreadThreads()).toEqual({ type: CLEAR_OTUS_UNREAD_THREADS });
  });
});
