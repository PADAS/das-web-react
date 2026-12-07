import { resetGlobalState } from '../../reducers/global-resettable';

import updatedEventsReducer, {
  ADD_UPDATED_EVENT,
  addUpdatedEvent,
  CLEAR_UPDATED_EVENTS,
  clearUpdatedEvents,
  INITIAL_STATE,
} from './';

describe('Ducks - Updated events', () => {
  test('starts with no updated events', () => {
    expect(updatedEventsReducer(undefined, { type: 'UNKNOWN' })).toEqual({ eventIds: [] });
  });

  test('adds an event once however many times it is updated', () => {
    const state = [addUpdatedEvent('event-1'), addUpdatedEvent('event-1'), addUpdatedEvent('event-2')]
      .reduce(updatedEventsReducer, INITIAL_STATE);

    expect(state).toEqual({ eventIds: ['event-1', 'event-2'] });
  });

  test('keeps the same state when an event already updated is added again', () => {
    const state = { eventIds: ['event-1'] };

    expect(updatedEventsReducer(state, addUpdatedEvent('event-1'))).toBe(state);
  });

  test('clears every updated event', () => {
    expect(updatedEventsReducer({ eventIds: ['event-1', 'event-2'] }, clearUpdatedEvents()))
      .toEqual({ eventIds: [] });
  });

  test('clears every updated event when the store is reset on sign out', () => {
    expect(updatedEventsReducer({ eventIds: ['event-1'] }, resetGlobalState())).toEqual({ eventIds: [] });
  });

  test('addUpdatedEvent carries the event id', () => {
    expect(addUpdatedEvent('event-1')).toEqual({ payload: 'event-1', type: ADD_UPDATED_EVENT });
  });

  test('clearUpdatedEvents carries nothing', () => {
    expect(clearUpdatedEvents()).toEqual({ type: CLEAR_UPDATED_EVENTS });
  });
});
