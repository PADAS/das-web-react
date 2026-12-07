import { generateStorageConfig } from '../../reducers/storage-config';
import globallyResettableReducer from '../../reducers/global-resettable';

// Actions
export const ATLAS_UNREAD_THREADS_STORAGE_KEY = 'atlasUnreadThreads';

export const ADD_ATLAS_UNREAD_THREAD = 'ATLAS_UNREAD_THREADS.ADD_ATLAS_UNREAD_THREAD';
export const CLEAR_ATLAS_UNREAD_THREADS = 'ATLAS_UNREAD_THREADS.CLEAR_ATLAS_UNREAD_THREADS';

// Action creators
export const addAtlasUnreadThread = (threadId) => ({ payload: threadId, type: ADD_ATLAS_UNREAD_THREAD });

export const clearAtlasUnreadThreads = () => ({ type: CLEAR_ATLAS_UNREAD_THREADS });

// Reducer
// An object, not a bare array, as redux-persist adds its own key to the state.
export const INITIAL_STATE = { threadIds: [] };

export const persistenceConfig = generateStorageConfig(ATLAS_UNREAD_THREADS_STORAGE_KEY);

const atlasUnreadThreadsReducer = (state = INITIAL_STATE, { payload, type }) => {
  switch (type) {
  case ADD_ATLAS_UNREAD_THREAD:
    return state.threadIds.includes(payload) ? state : { ...state, threadIds: [...state.threadIds, payload] };

  case CLEAR_ATLAS_UNREAD_THREADS:
    return { ...state, threadIds: INITIAL_STATE.threadIds };

  default:
    return state;
  }
};

export default globallyResettableReducer(atlasUnreadThreadsReducer, INITIAL_STATE);
