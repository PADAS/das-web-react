import { useContext } from 'react';
import isEqual from 'react-fast-compare';
import { useDispatch, useSelector } from 'react-redux';

import { INITIAL_FILTER_STATE, updatePatrolFilter } from '../../../../../ducks/patrol-filter';
import { resetGlobalDateRange, updateGlobalDateRange } from '../../../../../ducks/global-date-range';
import { TrackerContext } from '../../../../../utils/analytics';

import DateRangePopover, { OPEN_ENDS } from '../../../../../DateRangePopover';
import Settings from './Settings';

import * as styles from './styles.module.scss';

const PatrolDateRangePopover = (props) => {
  const dispatch = useDispatch();

  const dateRange = useSelector((state) => state.data.patrolFilter.filter.date_range);
  const patrolsOverlapDateRange = useSelector((state) => state.data.patrolFilter.filter.patrols_overlap_daterange);

  const tracker = useContext(TrackerContext);

  const isModified = !isEqual(INITIAL_FILTER_STATE.filter.date_range, dateRange)
    || INITIAL_FILTER_STATE.filter.patrols_overlap_daterange !== patrolsOverlapDateRange;

  const onChangeSettings = (newPatrolsOverlapDateRange) => {
    dispatch(updatePatrolFilter({ filter: { patrols_overlap_daterange: newPatrolsOverlapDateRange } }));

    tracker.track(newPatrolsOverlapDateRange ? 'Filter by date range overlap' : 'Filter by start date');
  };

  const onReset = () => {
    dispatch(resetGlobalDateRange());
    dispatch(updatePatrolFilter({
      filter: { patrols_overlap_daterange: INITIAL_FILTER_STATE.filter.patrols_overlap_daterange },
    }));
  };

  return <DateRangePopover
    dateRange={dateRange}
    isModified={isModified}
    onChange={(newDateRange) => dispatch(updateGlobalDateRange(newDateRange))}
    onReset={onReset}
    openEnd={OPEN_ENDS.END_OF_TODAY}
    {...props}
    >
    <div className={styles.settingsSection}>
      <Settings className={styles.settingsList} onChange={onChangeSettings} />
    </div>
  </DateRangePopover>;
};

export default PatrolDateRangePopover;
