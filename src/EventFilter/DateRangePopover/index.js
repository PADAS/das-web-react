import isEqual from 'react-fast-compare';
import { useDispatch, useSelector } from 'react-redux';

import { INITIAL_FILTER_STATE } from '../../ducks/event-filter';
import { resetGlobalDateRange, updateGlobalDateRange } from '../../ducks/global-date-range';

import DateRangePopover from '../../DateRangePopover';

const EventDateRangePopover = (props) => {
  const dispatch = useDispatch();

  const dateRange = useSelector((state) => state.data.eventFilter.filter.date_range);

  return <DateRangePopover
    dateRange={dateRange}
    isModified={!isEqual(INITIAL_FILTER_STATE.filter.date_range, dateRange)}
    onChange={(newDateRange) => dispatch(updateGlobalDateRange(newDateRange))}
    onReset={() => dispatch(resetGlobalDateRange())}
    {...props}
  />;
};

export default EventDateRangePopover;
