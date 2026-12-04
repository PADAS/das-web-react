import isEqual from 'react-fast-compare';

import { setTimeSliderState, setVirtualDate } from '../../../ducks/timeslider';
import { updateGlobalDateRangeForSession } from '../../../ducks/global-date-range';
import waitUntil from '../waitUntil';

const TIME_SLIDER_RESET_TIMEOUT_MS = 2000;
// Without an end to the range the slider's mount reset leaves no trace in the
// store, so it can only be waited out.
const TIME_SLIDER_MOUNT_DELAY_MS = 400;

const selectEventFilterDateRange = (state) => state.data.eventFilter.filter.date_range;
const selectTimeSliderState = (state) => state.view.timeSliderState;

// The slider resets its date to the range end when it mounts or the range
// moves, so the date is set once that reset has landed.
const setTimeSliderAt = async (store, dateRange, virtualDate) => {
  const wasActive = selectTimeSliderState(store.getState()).active;
  const previousDateRange = selectEventFilterDateRange(store.getState());

  store.dispatch(updateGlobalDateRangeForSession(dateRange));

  const currentDateRange = selectEventFilterDateRange(store.getState());

  store.dispatch(setTimeSliderState(true));

  if (!wasActive || !isEqual(previousDateRange, currentDateRange)) {
    if (currentDateRange.upper) {
      await waitUntil(
        () => selectTimeSliderState(store.getState()).virtualDate === currentDateRange.upper,
        TIME_SLIDER_RESET_TIMEOUT_MS,
        store
      );
    } else {
      await new Promise((resolve) => setTimeout(resolve, TIME_SLIDER_MOUNT_DELAY_MS));
    }
  }

  store.dispatch(setVirtualDate(virtualDate));
};

export default setTimeSliderAt;
