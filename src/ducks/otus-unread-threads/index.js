import { generateStorageConfig } from '../../reducers/storage-config';
import globallyResettableReducer from '../../reducers/global-resettable';

// Actions
export const OTUS_UNREAD_THREADS_STORAGE_KEY = 'otusUnreadThreads';

export const ADD_OTUS_UNREAD_THREAD = 'OTUS_UNREAD_THREADS.ADD_OTUS_UNREAD_THREAD';
export const CLEAR_OTUS_UNREAD_THREADS = 'OTUS_UNREAD_THREADS.CLEAR_OTUS_UNREAD_THREADS';

// Action creators
export const addOtusUnreadThread = (threadId) => ({ payload: threadId, type: ADD_OTUS_UNREAD_THREAD });

export const clearOtusUnreadThreads = () => ({ type: CLEAR_OTUS_UNREAD_THREADS });

// Reducer
// An object rather than the bare array, as redux-persist adds its own key to the state it keeps.
export const INITIAL_STATE = { threadIds: [] };

export const persistenceConfig = generateStorageConfig(OTUS_UNREAD_THREADS_STORAGE_KEY);

const otusUnreadThreadsReducer = (state = INITIAL_STATE, { payload, type }) => {
  switch (type) {
  case ADD_OTUS_UNREAD_THREAD:
    return state.threadIds.includes(payload) ? state : { ...state, threadIds: [...state.threadIds, payload] };

  case CLEAR_OTUS_UNREAD_THREADS:
    return { ...state, threadIds: INITIAL_STATE.threadIds };

  default:
    return state;
  }
};

const resettableOtusUnreadThreadsReducer = globallyResettableReducer(otusUnreadThreadsReducer, INITIAL_STATE);

// redux-persist writes its key onto the object a reducer returns, so it is given a copy of the initial state, never
// the initial state itself; otherwise a sign out would mark INITIAL_STATE as persisted and a new store would not load.
export default (state, action) => {
  const newState = resettableOtusUnreadThreadsReducer(state, action);

  return newState === INITIAL_STATE ? { ...INITIAL_STATE } : newState;
};
