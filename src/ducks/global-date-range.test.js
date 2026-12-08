import { applyMiddleware, combineReducers, legacy_createStore as createStore } from 'redux';
import { createTransform, persistReducer, persistStore } from 'redux-persist';
import { thunk } from 'redux-thunk';

import { generateDaysAgoDate } from '../utils/datetime';
import {
  INITIAL_FILTER_STATE as INITIAL_EVENT_FILTER_STATE,
  persistenceConfig as eventFilterPersistenceConfig,
} from './event-filter';
import { INITIAL_FILTER_STATE as INITIAL_PATROL_FILTER_STATE } from './patrol-filter';
import { setTimeSliderState } from './timeslider';

import {
  resetGlobalDateRange,
  updateGlobalDateRange,
  updateGlobalDateRangeForSession,
  USER_DATE_RANGE,
  withDefaultDateRangePersistence,
} from './global-date-range';
import eventFilterReducer from './event-filter';
import patrolFilterReducer from './patrol-filter';

const DEFAULT_DAYS = 30;

describe('Ducks - Global date range', () => {
  describe('withDefaultDateRangePersistence', () => {
    let initialFilterState, otherTransform, storageConfig;
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-23T15:00:00.000Z'));

      initialFilterState = {
        filter: { date_range: { lower: generateDaysAgoDate(DEFAULT_DAYS).toISOString(), upper: null }, text: '' },
      };
      otherTransform = createTransform((state) => state, (state) => state);
      storageConfig = { key: 'filter', transforms: [otherTransform] };
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const getDateRangeTransform = () => withDefaultDateRangePersistence(storageConfig, initialFilterState).transforms[1];

    test('keeps the storage config and its own transforms', () => {
      const persistenceConfig = withDefaultDateRangePersistence(storageConfig, initialFilterState);

      expect(persistenceConfig.key).toBe('filter');
      expect(persistenceConfig.transforms[0]).toBe(otherTransform);
    });

    test('stores a filter at the default date range without its date range', () => {
      const filter = { ...initialFilterState.filter, text: 'snare' };

      expect(getDateRangeTransform().in(filter, 'filter')).toEqual({ text: 'snare' });
    });

    test('stores a filter at a custom date range as it is', () => {
      const filter = { date_range: { lower: '2026-01-01T00:00:00.000Z', upper: null }, text: '' };

      expect(getDateRangeTransform().in(filter, 'filter')).toEqual(filter);
    });

    test('restores a default date range stored on an earlier day as the default of the day the app loads', () => {
      const storedFilter = getDateRangeTransform().in(initialFilterState.filter, 'filter');

      jest.setSystemTime(new Date('2026-11-24T15:00:00.000Z'));
      initialFilterState.filter.date_range = { lower: generateDaysAgoDate(DEFAULT_DAYS).toISOString(), upper: null };

      expect(getDateRangeTransform().out(storedFilter, 'filter')).toEqual({
        date_range: { lower: '2026-10-25T00:00:00.000Z', upper: null },
        text: '',
      });
    });

    test('restores a custom date range as it is', () => {
      const filter = { date_range: { lower: '2026-01-01T00:00:00.000Z', upper: null }, text: '' };

      expect(getDateRangeTransform().out(filter, 'filter')).toEqual(filter);
    });

    test('leaves the other keys of the filter state alone', () => {
      expect(getDateRangeTransform().in(['active'], 'state')).toEqual(['active']);
    });

    test('stores the user\'s own date range while a session range is set', () => {
      const filter = {
        date_range: {
          [USER_DATE_RANGE]: { lower: '2026-01-01T00:00:00.000Z', upper: null },
          lower: '2025-01-01T00:00:00.000Z',
          upper: '2025-01-02T00:00:00.000Z',
        },
        text: '',
      };

      expect(getDateRangeTransform().in(filter, 'filter')).toEqual({
        date_range: { lower: '2026-01-01T00:00:00.000Z', upper: null },
        text: '',
      });
    });

    test('stores a user\'s own default date range as absent while a session range is set', () => {
      const filter = {
        date_range: {
          [USER_DATE_RANGE]: { ...initialFilterState.filter.date_range },
          lower: '2025-01-01T00:00:00.000Z',
          upper: null,
        },
        text: '',
      };

      expect(getDateRangeTransform().in(filter, 'filter')).toEqual({ text: '' });
    });
  });

  describe('the Events and Patrols filter reducers', () => {
    const SESSION_DATE_RANGE = { lower: '2025-03-01T00:00:00.000Z', upper: '2025-03-02T00:00:00.000Z' };
    const USER_RANGE = { lower: '2026-01-01T00:00:00.000Z', upper: null };

    const reduce = (reducer, initialState, actions) => actions.reduce(reducer, initialState);
    const dispatchThunk = (thunk) => {
      let action;
      thunk((dispatchedAction) => {
        action = dispatchedAction;
      });

      return action;
    };

    test.each([
      ['Events', eventFilterReducer, INITIAL_EVENT_FILTER_STATE],
      ['Patrols', patrolFilterReducer, INITIAL_PATROL_FILTER_STATE],
    ])('the %s filter takes a session date range, keeping the rest of its filter', (_, reducer, initialState) => {
      const state = reduce(reducer, { ...initialState, filter: { ...initialState.filter, text: 'snare' } }, [
        dispatchThunk(updateGlobalDateRange(USER_RANGE)),
        updateGlobalDateRangeForSession(SESSION_DATE_RANGE),
      ]);

      expect(state.filter).toEqual({
        ...initialState.filter,
        date_range: { ...SESSION_DATE_RANGE, [USER_DATE_RANGE]: USER_RANGE },
        text: 'snare',
      });
    });

    test.each([
      ['Events', eventFilterReducer, INITIAL_EVENT_FILTER_STATE],
      ['Patrols', patrolFilterReducer, INITIAL_PATROL_FILTER_STATE],
    ])('the %s filter restores the user\'s range when the time slider closes', (_, reducer, initialState) => {
      const state = reduce(reducer, initialState, [
        dispatchThunk(updateGlobalDateRange(USER_RANGE)),
        updateGlobalDateRangeForSession(SESSION_DATE_RANGE),
        updateGlobalDateRangeForSession({ ...SESSION_DATE_RANGE, upper: null }),
        setTimeSliderState(true),
        setTimeSliderState(false),
      ]);

      expect(state.filter.date_range).toEqual(USER_RANGE);
      expect(state.filter.date_range[USER_DATE_RANGE]).toBeUndefined();
    });

    test.each([
      ['Events', eventFilterReducer, INITIAL_EVENT_FILTER_STATE],
      ['Patrols', patrolFilterReducer, INITIAL_PATROL_FILTER_STATE],
    ])('the %s filter keeps the range the user sets during a session', (_, reducer, initialState) => {
      const state = reduce(reducer, initialState, [
        updateGlobalDateRangeForSession(SESSION_DATE_RANGE),
        dispatchThunk(updateGlobalDateRange(USER_RANGE)),
        setTimeSliderState(false),
      ]);

      expect(state.filter.date_range).toEqual(USER_RANGE);
    });

    test.each([
      ['Events', eventFilterReducer, INITIAL_EVENT_FILTER_STATE],
      ['Patrols', patrolFilterReducer, INITIAL_PATROL_FILTER_STATE],
    ])('the %s filter keeps the default range the user resets to during a session', (_, reducer, initialState) => {
      const state = reduce(reducer, initialState, [
        dispatchThunk(updateGlobalDateRange(USER_RANGE)),
        updateGlobalDateRangeForSession(SESSION_DATE_RANGE),
        dispatchThunk(resetGlobalDateRange()),
        setTimeSliderState(false),
      ]);

      expect(state.filter.date_range).toEqual(initialState.filter.date_range);
    });

    test.each([
      ['Events', eventFilterReducer, INITIAL_EVENT_FILTER_STATE],
      ['Patrols', patrolFilterReducer, INITIAL_PATROL_FILTER_STATE],
    ])('the %s filter keeps a user change that spreads the session range', (_, reducer, initialState) => {
      const state = reduce(reducer, initialState, [
        dispatchThunk(updateGlobalDateRange(USER_RANGE)),
        updateGlobalDateRangeForSession(SESSION_DATE_RANGE),
      ]);
      const changedState = reduce(reducer, state, [
        dispatchThunk(updateGlobalDateRange({ ...state.filter.date_range, upper: '2025-03-05T00:00:00.000Z' })),
        setTimeSliderState(false),
      ]);

      expect(changedState.filter.date_range).toEqual({ ...SESSION_DATE_RANGE, upper: '2025-03-05T00:00:00.000Z' });
      expect(changedState.filter.date_range[USER_DATE_RANGE]).toBeUndefined();
    });
  });

  describe('through redux-persist', () => {
    const USER_RANGE = { lower: '2026-01-01T00:00:00.000Z', upper: null };

    let storedItems, storage;
    beforeEach(() => {
      storedItems = {};
      storage = {
        getItem: jest.fn((key) => Promise.resolve(storedItems[key] ?? null)),
        removeItem: jest.fn((key) => {
          delete storedItems[key];

          return Promise.resolve();
        }),
        setItem: jest.fn((key, value) => {
          storedItems[key] = value;

          return Promise.resolve();
        }),
      };
    });

    const createPersistedStore = async () => {
      const store = createStore(
        combineReducers({
          eventFilter: persistReducer({ ...eventFilterPersistenceConfig, storage }, eventFilterReducer),
        }),
        applyMiddleware(thunk)
      );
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

    const readStoredDateRange = () => {
      const storedState = JSON.parse(storedItems[`persist:${eventFilterPersistenceConfig.key}`]);

      return JSON.parse(storedState.filter).date_range;
    };

    test('stores the user\'s range, and restores it when the time slider closes', async () => {
      const { persistor, store } = await createPersistedStore();

      await store.dispatch(updateGlobalDateRange(USER_RANGE));
      store.dispatch(updateGlobalDateRangeForSession({ lower: '2025-03-01T00:00:00.000Z', upper: null }));
      store.dispatch(setTimeSliderState(true));
      await persistor.flush();

      expect(readStoredDateRange()).toEqual(USER_RANGE);
      expect(store.getState().eventFilter.filter.date_range.lower).toBe('2025-03-01T00:00:00.000Z');

      store.dispatch(setTimeSliderState(false));

      expect(store.getState().eventFilter.filter.date_range).toEqual(USER_RANGE);
    });
  });
});
