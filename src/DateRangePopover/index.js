import { useContext, useId, useRef, useState } from 'react';
import { isValid, parseISO, subSeconds } from 'date-fns';
import Popover from 'react-bootstrap/Popover';
import { useTranslation } from 'react-i18next';

import {
  calcFriendlyDurationString,
  endOfToday,
  format,
  formatDateToLocalISO,
  generateDaysAgoDate,
  generateMonthsAgoDate,
  generateWeeksAgoDate,
  STANDARD_DATE_FORMAT,
} from '../utils/datetime';
import { TrackerContext } from '../utils/analytics';
import useModalPopover from '../hooks/useModalPopover';

import { EMPTY_DATE_VALUE } from '../DatePicker';
import DateTimePicker, { EMPTY_DATE_TIME_VALUE } from '../DateTimePicker';

import * as styles from './styles.module.scss';

export const OPEN_ENDS = { END_OF_TODAY: 'endOfToday', NOW: 'now' };

const MIN_DATE_TIME = formatDateToLocalISO(new Date('2000-01-01'));

// A preset up to the present leaves the end open, so a feed keeps taking new
// items rather than stopping at midnight.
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

const IS_DATE_RANGE_OPEN_ENDED_BY_OPEN_END = {
  // Requests end an open range today, so a range ending today is open too.
  [OPEN_ENDS.END_OF_TODAY]: (dateRange) => !dateRange.upper
    || new Date(dateRange.upper).getTime() === endOfToday().getTime(),
  [OPEN_ENDS.NOW]: (dateRange) => !dateRange.upper,
};

const DateRangePopover = ({
  children,
  className = '',
  dateRange,
  isModified,
  isStartDateRequired = true,
  onChange,
  onClose,
  onReset,
  openEnd = OPEN_ENDS.NOW,
  ref,
  trigger,
  ...otherProps
}) => {
  const { t } = useTranslation('filters', { keyPrefix: 'dateRangePopover' });

  const tracker = useContext(TrackerContext);

  const bodyRef = useRef(null);

  const emptyEndDateMessageId = useId();
  const endDateLabelId = useId();
  const startDateLabelId = useId();

  // A date typed halfway is no date yet, so it is held here rather than sent
  // on until it parses.
  const [endDateTimeDraft, setEndDateTimeDraft] = useState(null);
  const [startDateTimeDraft, setStartDateTimeDraft] = useState(null);

  const { focusPopover, onKeyDown } = useModalPopover(bodyRef, trigger, onClose);

  const isDateRangeOpenEnded = IS_DATE_RANGE_OPEN_ENDED_BY_OPEN_END[openEnd];

  const endDate = dateRange.upper ? new Date(dateRange.upper) : null;
  const isEndDateOpen = isDateRangeOpenEnded(dateRange);
  const isEndDateEmpty = isEndDateOpen && !endDateTimeDraft;
  const selectedPresetId = DATE_RANGE_PRESETS.find((preset) => new Date(dateRange.lower).getTime()
    === preset.getLower().getTime()
    && (preset.getUpper
      ? endDate?.getTime() === preset.getUpper().getTime()
      : isEndDateOpen))?.id;
  const startDate = dateRange.lower ? new Date(dateRange.lower) : null;

  const onChangeEndDateTime = (newEndDateTime) => {
    const newEndDate = parseISO(newEndDateTime);

    // With no date, a time typed into an open end is only a draft.
    if (newEndDateTime.startsWith(`${EMPTY_DATE_VALUE}T`) && !isEndDateOpen) {
      setEndDateTimeDraft(null);

      updateDateRange({ upper: null });

      tracker.track('Clear end date filter');
    } else if (isValid(newEndDate)) {
      setEndDateTimeDraft(null);

      updateDateRange({ upper: newEndDate.toISOString() });

      tracker.track('Change end date filter');
    } else {
      setEndDateTimeDraft(newEndDateTime === EMPTY_DATE_TIME_VALUE ? null : newEndDateTime);
    }
  };

  const onChangeStartDateTime = (newStartDateTime) => {
    const newStartDate = parseISO(newStartDateTime);

    if (!isStartDateRequired && newStartDateTime.startsWith(`${EMPTY_DATE_VALUE}T`) && startDate) {
      setStartDateTimeDraft(null);

      updateDateRange({ lower: null });

      tracker.track('Clear start date filter');
    } else if (isValid(newStartDate)) {
      setStartDateTimeDraft(null);

      updateDateRange({ lower: newStartDate.toISOString() });

      tracker.track('Change start date filter');
    } else {
      setStartDateTimeDraft(newStartDateTime === EMPTY_DATE_TIME_VALUE ? null : newStartDateTime);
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
  const onClickReset = () => {
    setEndDateTimeDraft(null);
    setStartDateTimeDraft(null);

    onReset();

    focusPopover();

    tracker.track('Click reset date filters');
  };

  const renderRangeDescription = () => {
    if (startDate) {
      return calcFriendlyDurationString(startDate, endDate);
    }
    return endDate
      ? t('untilDateDescription', { date: format(endDate, STANDARD_DATE_FORMAT) })
      : t('anyDateDescription');
  };

  // An end shown as open is sent as open.
  const updateDateRange = (dateRangeUpdate) => onChange({
    ...dateRange,
    upper: isEndDateOpen ? null : dateRange.upper,
    ...dateRangeUpdate,
  });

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
          <p aria-live="polite" className={styles.rangeDescription}>{renderRangeDescription()}</p>

          {isModified && <button
            aria-label={t('resetButtonLabel')}
            className={styles.resetButton}
            onClick={onClickReset}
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
            required={isStartDateRequired}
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
              value={endDateTimeDraft ?? (isEndDateOpen ? EMPTY_DATE_TIME_VALUE : formatDateToLocalISO(endDate))}
            />

            {isEndDateEmpty && <span className={styles.emptyEndDateMessage} id={emptyEndDateMessageId}>
              {t(`openEndMessage.${openEnd}`)}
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

      {children}
    </Popover.Body>
  </Popover>;
};

export default DateRangePopover;
