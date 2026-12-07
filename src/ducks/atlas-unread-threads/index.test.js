import { createStore } from 'redux';
import { persistReducer, persistStore } from 'redux-persist';

import { resetGlobalState } from '../../reducers/global-resettable';

import atlasUnreadThreadsReducer, {
  ADD_ATLAS_UNREAD_THREAD,
  addAtlasUnreadThread,
  CLEAR_ATLAS_UNREAD_THREADS,
  clearAtlasUnreadThreads,
  INITIAL_STATE,
  persistenceConfig,
} from './';

const createReloadableStorage = () => {
  const items = {};

  return {
    getItem: async (key) => items[key] ?? null,
    removeItem: async (key) => { delete items[key]; },
    setItem: async (key, value) => { items[key] = value; },
  };
};

const startPersistedStore = async (storage) => {
  let reducer;
  jest.isolateModules(() => {
    reducer = require('./').default;
  });

  const store = createStore(persistReducer({ ...persistenceConfig, storage }, reducer));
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

describe('Ducks - Atlas unread threads', () => {
  test('starts with no unread threads', () => {
    expect(atlasUnreadThreadsReducer(undefined, { type: 'UNKNOWN' })).toEqual({ threadIds: [] });
  });

  test('adds a thread once however many of its replies are unread', () => {
    const state = [addAtlasUnreadThread('thread-1'), addAtlasUnreadThread('thread-1'), addAtlasUnreadThread('thread-2')]
      .reduce(atlasUnreadThreadsReducer, INITIAL_STATE);

    expect(state).toEqual({ threadIds: ['thread-1', 'thread-2'] });
  });

  test('keeps the same state when a thread already unread is added again', () => {
    const state = { threadIds: ['thread-1'] };

    expect(atlasUnreadThreadsReducer(state, addAtlasUnreadThread('thread-1'))).toBe(state);
  });

  test('clears every unread thread', () => {
    expect(atlasUnreadThreadsReducer({ threadIds: ['thread-1', 'thread-2'] }, clearAtlasUnreadThreads()))
      .toEqual({ threadIds: [] });
  });

  test('clears every unread thread when the store is reset on sign out', () => {
    expect(atlasUnreadThreadsReducer({ threadIds: ['thread-1'] }, resetGlobalState())).toEqual({ threadIds: [] });
  });

  test('adds and clears threads once wrapped for persistence', () => {
    const persistedReducer = persistReducer(persistenceConfig, atlasUnreadThreadsReducer);

    const addedState = [{ type: 'UNKNOWN' }, addAtlasUnreadThread('thread-1')].reduce(persistedReducer, undefined);

    expect(addedState.threadIds).toEqual(['thread-1']);
    expect(persistedReducer(addedState, clearAtlasUnreadThreads()).threadIds).toEqual([]);
  });

  describe('across a reload', () => {
    let storage;
    beforeEach(() => {
      storage = createReloadableStorage();
    });

    test('keeps the unread threads', async () => {
      const { persistor, store } = await startPersistedStore(storage);
      store.dispatch(addAtlasUnreadThread('thread-1'));
      store.dispatch(addAtlasUnreadThread('thread-2'));
      await persistor.flush();

      const { store: reloadedStore } = await startPersistedStore(storage);

      expect(reloadedStore.getState().threadIds).toEqual(['thread-1', 'thread-2']);
    });

    test('keeps the threads cleared once they were cleared', async () => {
      const { persistor, store } = await startPersistedStore(storage);
      store.dispatch(addAtlasUnreadThread('thread-1'));
      await persistor.flush();
      store.dispatch(clearAtlasUnreadThreads());
      await persistor.flush();

      const { store: reloadedStore } = await startPersistedStore(storage);

      expect(reloadedStore.getState().threadIds).toEqual([]);
    });

    test('keeps the threads cleared once the store was reset on sign out', async () => {
      const { persistor, store } = await startPersistedStore(storage);
      store.dispatch(addAtlasUnreadThread('thread-1'));
      await persistor.flush();
      store.dispatch(resetGlobalState());
      await persistor.flush();

      const { store: reloadedStore } = await startPersistedStore(storage);

      expect(reloadedStore.getState().threadIds).toEqual([]);
    });
  });

  test('addAtlasUnreadThread carries the thread id', () => {
    expect(addAtlasUnreadThread('thread-1')).toEqual({ payload: 'thread-1', type: ADD_ATLAS_UNREAD_THREAD });
  });

  test('clearAtlasUnreadThreads carries nothing', () => {
    expect(clearAtlasUnreadThreads()).toEqual({ type: CLEAR_ATLAS_UNREAD_THREADS });
  });
});
