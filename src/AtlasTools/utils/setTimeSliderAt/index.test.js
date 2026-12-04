import {
  createAtlasToolsState,
  createAtlasToolsStore,
  mountTimeSliderMock,
} from '../../../__test-helpers/atlasTools';
import { setTimeSliderState } from '../../../ducks/timeslider';

import setTimeSliderAt from './';

const DATE_RANGE = { lower: '2026-11-20T00:00:00.000Z', upper: '2026-11-22T00:00:00.000Z' };
const USER_DATE_RANGE = { lower: '2026-11-01T00:00:00.000Z', upper: null };
const VIRTUAL_DATE = '2026-11-21T00:00:00.000Z';

describe('AtlasTools - utils - setTimeSliderAt', () => {
  let state, store, unmountTimeSlider;
  beforeEach(() => {
    state = createAtlasToolsState();
  });

  afterEach(() => {
    unmountTimeSlider?.();
  });

  const createStore = () => {
    store = createAtlasToolsStore(state);
    unmountTimeSlider = mountTimeSliderMock(store);
  };

  const getTimeSliderState = () => store.getState().view.timeSliderState;

  test('opens the slider at the date, once the slider has reset to the end of the new range', async () => {
    createStore();

    await setTimeSliderAt(store, DATE_RANGE, VIRTUAL_DATE);
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(getTimeSliderState()).toMatchObject({ active: true, virtualDate: VIRTUAL_DATE });
    expect(store.getState().data.eventFilter.filter.date_range).toMatchObject(DATE_RANGE);
    expect(store.getState().data.patrolFilter.filter.date_range).toMatchObject(DATE_RANGE);
  });

  test('moves the date of an open slider that keeps its range', async () => {
    state.data.eventFilter.filter.date_range = DATE_RANGE;
    state.data.patrolFilter.filter.date_range = DATE_RANGE;
    state.view.timeSliderState = { active: true, virtualDate: DATE_RANGE.upper };
    createStore();

    await setTimeSliderAt(store, DATE_RANGE, VIRTUAL_DATE);

    expect(getTimeSliderState().virtualDate).toBe(VIRTUAL_DATE);
  });

  test('opens the slider at the date when the range has no end', async () => {
    createStore();

    await setTimeSliderAt(store, { lower: DATE_RANGE.lower, upper: null }, VIRTUAL_DATE);
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(getTimeSliderState()).toMatchObject({ active: true, virtualDate: VIRTUAL_DATE });
  });

  test('sets the range for the session only, so closing the slider restores the user\'s', async () => {
    createStore();

    await setTimeSliderAt(store, DATE_RANGE, VIRTUAL_DATE);
    store.dispatch(setTimeSliderState(false));

    expect(store.getState().data.eventFilter.filter.date_range).toEqual(USER_DATE_RANGE);
    expect(store.getState().data.patrolFilter.filter.date_range).toEqual(USER_DATE_RANGE);
  });
});
