import globallyResettableReducer from '../../reducers/global-resettable';

// Actions
export const ADD_UPDATED_EVENT = 'UPDATED_EVENTS.ADD_UPDATED_EVENT';
export const CLEAR_UPDATED_EVENTS = 'UPDATED_EVENTS.CLEAR_UPDATED_EVENTS';

// Action creators
export const addUpdatedEvent = (eventId) => ({ payload: eventId, type: ADD_UPDATED_EVENT });

export const clearUpdatedEvents = () => ({ type: CLEAR_UPDATED_EVENTS });

// Reducer
export const INITIAL_STATE = { eventIds: [] };

const updatedEventsReducer = (state = INITIAL_STATE, { payload, type }) => {
  switch (type) {
  case ADD_UPDATED_EVENT:
    return state.eventIds.includes(payload) ? state : { ...state, eventIds: [...state.eventIds, payload] };

  case CLEAR_UPDATED_EVENTS:
    return { ...state, eventIds: INITIAL_STATE.eventIds };

  default:
    return state;
  }
};

export default globallyResettableReducer(updatedEventsReducer, INITIAL_STATE);
