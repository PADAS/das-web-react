import isEqual from 'react-fast-compare';

import { setTimeSliderState, setVirtualDate } from '../../../ducks/timeslider';
import { updateEventFilter } from '../../../ducks/event-filter';
import waitUntil from '../waitUntil';

export const TIME_SLIDER_RESET_TIMEOUT_MS = 2000;
// Without an end to the range the slider's mount reset leaves no trace in the
// store, so it can only be waited out.
export const TIME_SLIDER_MOUNT_DELAY_MS = 400;

const selectEventFilterDateRange = (state) => state.data.eventFilter.filter.date_range;
const selectTimeSliderState = (state) => state.view.timeSliderState;

// The slider resets its date to the range end when it mounts or the range
// moves, so the date is set once that reset has landed.
const setTimeSliderAt = async (store, { dateRange, virtualDate }) => {
  const wasActive = selectTimeSliderState(store.getState()).active;
  const previousDateRange = selectEventFilterDateRange(store.getState());

  if (dateRange) store.dispatch(updateEventFilter({ filter: { date_range: dateRange } }));

  const currentDateRange = selectEventFilterDateRange(store.getState());

  store.dispatch(setTimeSliderState(true));

  if (!wasActive || !isEqual(previousDateRange, currentDateRange)) {
    if (currentDateRange.upper) {
      await waitUntil(
        () => selectTimeSliderState(store.getState()).virtualDate === currentDateRange.upper,
        { store, timeoutMs: TIME_SLIDER_RESET_TIMEOUT_MS }
      );
    } else {
      await new Promise((resolve) => setTimeout(resolve, TIME_SLIDER_MOUNT_DELAY_MS));
    }
  }

  if (virtualDate) store.dispatch(setVirtualDate(virtualDate));
};

export default setTimeSliderAt;
