import { useContext, useId, useRef, useState } from 'react';
import isEqual from 'react-fast-compare';
import { isValid, subSeconds } from 'date-fns';
import Popover from 'react-bootstrap/Popover';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import {
  calcFriendlyDurationString,
  formatDateToLocalISO,
  generateDaysAgoDate,
  generateMonthsAgoDate,
  generateWeeksAgoDate,
  parseDisplayDateTime,
} from '../../utils/datetime';
import { INITIAL_FILTER_STATE } from '../../ducks/event-filter';
import { resetGlobalDateRange, updateGlobalDateRange } from '../../ducks/global-date-range';
import { TrackerContext } from '../../utils/analytics';
import useModalPopover from '../../hooks/useModalPopover';

import { EMPTY_DATE_VALUE } from '../../DatePicker';
import DateTimePicker, { EMPTY_DATE_TIME_VALUE } from '../../DateTimePicker';

import * as styles from './styles.module.scss';

const MIN_DATE_TIME = formatDateToLocalISO(new Date('2000-01-01'));

// A preset up to the present leaves the end open, so the feed keeps taking new
// events rather than stopping at midnight.
const DATE_RANGE_PRESETS = [
  { getLower: () => generateDaysAgoDate(0), id: 'today', trackingLabel: 'today' },
  {
    getLower: () => generateDaysAgoDate(1),
    getUpper: () => subSeconds(generateDaysAgoDate(0), 1),
    id: 'yesterday',
    trackingLabel: 'yesterday',
  },
  { getLower: () => generateWeeksAgoDate(1), id: 'lastSevenDays', trackingLabel: 'last week' },
  { getLower: () => generateDaysAgoDate(30), id: 'lastThirtyDays', trackingLabel: 'last 30 days' },
  { getLower: () => generateMonthsAgoDate(3), id: 'lastThreeMonths', trackingLabel: 'last three months' },
];

const isPresetSelected = (preset, dateRange) => new Date(dateRange.lower).getTime() === preset.getLower().getTime()
  && (dateRange.upper ? new Date(dateRange.upper).getTime() : null) === (preset.getUpper?.().getTime() ?? null);

const DateRangePopover = ({ className = '', onClose, ref, trigger, ...otherProps }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('filters', { keyPrefix: 'eventFilters.dateRangePopover' });

  const dateRange = useSelector((state) => state.data.eventFilter.filter.date_range);

  const tracker = useContext(TrackerContext);

  const bodyRef = useRef(null);

  const emptyEndDateMessageId = useId();
  const endDateLabelId = useId();
  const startDateLabelId = useId();

  // A date typed halfway is no date yet, so it is held here rather than stored
  // until it parses.
  const [endDateTimeDraft, setEndDateTimeDraft] = useState(null);
  const [startDateTimeDraft, setStartDateTimeDraft] = useState(null);

  const { focusPopover, onKeyDown } = useModalPopover(bodyRef, trigger, onClose);

  // A range with no end runs until now.
  const endDate = dateRange.upper ? new Date(dateRange.upper) : null;
  const isEndDateEmpty = !endDate && !endDateTimeDraft;
  const isDatesModified = !isEqual(INITIAL_FILTER_STATE.filter.date_range, dateRange);
  const selectedPresetId = DATE_RANGE_PRESETS.find((preset) => isPresetSelected(preset, dateRange))?.id;
  const startDate = dateRange.lower ? new Date(dateRange.lower) : null;

  const updateDateRange = (dateRangeUpdate) => dispatch(updateGlobalDateRange({ ...dateRange, ...dateRangeUpdate }));

  const onChangeEndDateTime = (newEndDateTime) => {
    const newEndDate = parseDisplayDateTime(newEndDateTime);

    if (newEndDateTime.startsWith(`${EMPTY_DATE_VALUE}T`)) {
      setEndDateTimeDraft(null);

      updateDateRange({ upper: null });

      tracker.track('Clear end date filter');
    } else if (isValid(newEndDate)) {
      setEndDateTimeDraft(null);

      updateDateRange({ upper: newEndDate.toISOString() });

      tracker.track('Change end date filter');
    } else {
      setEndDateTimeDraft(newEndDateTime);
    }
  };

  const onChangeStartDateTime = (newStartDateTime) => {
    const newStartDate = parseDisplayDateTime(newStartDateTime);

    if (isValid(newStartDate)) {
      setStartDateTimeDraft(null);

      updateDateRange({ lower: newStartDate.toISOString() });

      tracker.track('Change start date filter');
    } else {
      setStartDateTimeDraft(newStartDateTime);
    }
  };

  const onClickPreset = (preset) => {
    setEndDateTimeDraft(null);
    setStartDateTimeDraft(null);

    updateDateRange({ lower: preset.getLower().toISOString(), upper: preset.getUpper?.().toISOString() ?? null });

    tracker.track('Select date range preset', `Date Range: ${preset.trackingLabel}`);
  };

  // The reset button leaves with the filters it clears, so focus moves on to
  // the popover rather than dropping to the page.
  const onReset = () => {
    setEndDateTimeDraft(null);
    setStartDateTimeDraft(null);

    dispatch(resetGlobalDateRange());

    focusPopover();

    tracker.track('Click reset date filters');
  };

  return <Popover
    aria-label={t('title')}
    aria-modal="true"
    className={`${styles.dateRangePopover} ${className}`}
    onKeyDown={onKeyDown}
    ref={ref}
    role="dialog"
    tabIndex={-1}
    {...otherProps}
    >
    <Popover.Body className={styles.body} ref={bodyRef}>
      <div className={styles.rangeSection}>
        <div className={styles.rangeDescriptionRow}>
          <p aria-live="polite" className={styles.rangeDescription}>
            {calcFriendlyDurationString(startDate, endDate)}
          </p>

          {isDatesModified && <button
            aria-label={t('resetButtonLabel')}
            className={styles.resetButton}
            onClick={onReset}
            type="button"
          >
            {t('resetButton')}
          </button>}
        </div>

        <div className={styles.dateField}>
          <span className={styles.label} id={startDateLabelId}>{t('startDateLabel')}</span>

          <DateTimePicker
            // A date that does not parse, such as February 31, is left unapplied.
            aria-invalid={!!startDateTimeDraft}
            aria-labelledby={startDateLabelId}
            max={endDate ? formatDateToLocalISO(endDate) : undefined}
            min={MIN_DATE_TIME}
            onChange={onChangeStartDateTime}
            required
            value={startDateTimeDraft ?? (startDate ? formatDateToLocalISO(startDate) : EMPTY_DATE_TIME_VALUE)}
          />
        </div>

        <div className={styles.dateField}>
          <span className={styles.label} id={endDateLabelId}>{t('endDateLabel')}</span>

          <div className={styles.dateInputs}>
            <DateTimePicker
              aria-describedby={isEndDateEmpty ? emptyEndDateMessageId : undefined}
              aria-invalid={!!endDateTimeDraft}
              aria-labelledby={endDateLabelId}
              min={startDate ? formatDateToLocalISO(startDate) : MIN_DATE_TIME}
              onChange={onChangeEndDateTime}
              value={endDateTimeDraft ?? (endDate ? formatDateToLocalISO(endDate) : EMPTY_DATE_TIME_VALUE)}
            />

            {isEndDateEmpty && <span className={styles.emptyEndDateMessage} id={emptyEndDateMessageId}>
              {t('emptyEndDateMessage')}
            </span>}
          </div>
        </div>
      </div>

      <div aria-label={t('presetsGroupLabel')} className={styles.presets} role="group">
        {DATE_RANGE_PRESETS.map((preset) => <button
          aria-current={preset.id === selectedPresetId}
          className={`${styles.presetButton} ${preset.id === selectedPresetId ? styles.active : ''}`}
          key={preset.id}
          onClick={() => onClickPreset(preset)}
          type="button"
        >
          {t(`presetButtons.${preset.id}`)}
        </button>)}
      </div>
    </Popover.Body>
  </Popover>;
};

export default DateRangePopover;
