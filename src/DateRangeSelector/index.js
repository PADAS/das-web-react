import { memo, useCallback, useEffect, useRef, useState } from 'react';
import Button from 'react-bootstrap/Button';
import { isValid, subSeconds } from 'date-fns';

import DateTimePicker, { EMPTY_DATE_TIME_VALUE } from '../DateTimePicker';
import FilterSettingsControl from '../FilterSettingsControl';

import * as styles from './styles.module.scss';
import { ReactComponent as GearIcon } from '../common/images/icons/gear.svg';
import {
  addTimeZoneToLabel,
  formatDateToLocalISO,
  generateDaysAgoDate,
  generateMonthsAgoDate,
  generateWeeksAgoDate,
  parseDisplayDateTime,
} from '../utils/datetime';

import DateRangeSelectionString from './DateRangeSelectionString';

import { useTranslation } from 'react-i18next';

const DateRangeSelector = ({
  maxDate = new Date(),
  requireStart = false,
  requireEnd = false,
  onClickDateRangePreset = null,
  showPresets = false,
  startDate,
  endDate,
  endMaxDate,
  onStartDateChange,
  onEndDateChange,
  onFilterSettingsToggle,
  isAtDefault = false,
  defaultFriendlyString,
  startDateNullMessage,
  endDateNullMessage,
  className,
  popoverClassName,
  placement,
  filterSettings,
  endDateLabelClass = '',
  startDateLabelClass = '',
  ...rest
}) => {
  const { t } = useTranslation('filters', { keyPrefix: 'dateRangeSelector' });
  const {
    startDateLabel = t('startDateLabel'),
    endDateLabel = t('endDateLabel')
  } = rest;

  const showStartNullMessage = !requireStart && !startDate && !!startDateNullMessage;
  const showEndNullMessage = !requireEnd && !endDate && !!endDateNullMessage;

  const settingsButtonRef = useRef(null);
  const popoverRef = useRef(null);
  const containerRef = useRef(null);

  const [filterSettingsOpen, setFilterSettingsPopoverState] = useState(false);
  const [endDateTime, setEndDateTime] = useState(endDate ? formatDateToLocalISO(endDate) : EMPTY_DATE_TIME_VALUE);
  const [startDateTime, setStartDateTime] = useState(startDate
    ? formatDateToLocalISO(startDate)
    : EMPTY_DATE_TIME_VALUE);

  const hideFilterSettings = () => {
    if (filterSettingsOpen) setFilterSettingsPopoverState(false);
  };

  const toggleFilterSettingsPopover = useCallback(() => {
    setFilterSettingsPopoverState(!filterSettingsOpen);
    onFilterSettingsToggle && onFilterSettingsToggle(!filterSettingsOpen);
  }, [filterSettingsOpen, onFilterSettingsToggle]);

  const onStartDateTimePickerChange = (newStartDateTime) => {
    setStartDateTime(newStartDateTime);

    const parsedNewStartDateTime = parseDisplayDateTime(newStartDateTime);
    if (isValid(parsedNewStartDateTime)) {
      onStartDateChange(parsedNewStartDateTime);
    }
  };

  const onEndDateTimePickerChange = (newEndDateTime) => {
    setEndDateTime(newEndDateTime);

    const parsedNewEndDateTime = parseDisplayDateTime(newEndDateTime);
    if (isValid(parsedNewEndDateTime)) {
      onEndDateChange(parsedNewEndDateTime);
    }
  };

  const onDateRangePresetButtonClick = (lower, upper, label) => {
    onClickDateRangePreset?.({ lower, upper }, label);

    if (!upper) {
      setEndDateTime(EMPTY_DATE_TIME_VALUE);
    }
  };

  useEffect(() => {
    // Updating state from this effect is intended.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStartDateTime(startDate ? formatDateToLocalISO(startDate) : EMPTY_DATE_TIME_VALUE);
  }, [startDate]);

  useEffect(() => {
    // Updating state from this effect is intended.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEndDateTime(endDate ? formatDateToLocalISO(endDate) : EMPTY_DATE_TIME_VALUE);
  }, [endDate]);

  return <div className={className || '' } ref={containerRef}>
    <div  className={styles.currentSelectedRange}>
      { (!!isAtDefault && !!defaultFriendlyString)
        ? <span className={styles.rangeString}>
          <strong>{defaultFriendlyString}</strong>
        </span>
        : <DateRangeSelectionString className={styles.rangeString} startDate={startDate} endDate={endDate} />
      }
    </div>
    <div className={startDateLabel ? styles.dateSelectorWrapper : styles.dateSelectorWrapperInline}>
      <label data-testid='dateRangeSelector-startLabel' className={`${styles.label} ${startDateLabelClass}`}>
        {startDateLabel && <span>{addTimeZoneToLabel(startDateLabel, startDate)}</span>}
        <span onClick={hideFilterSettings}>
          <DateTimePicker
            datePickerProps={{
              reactDatePickerProps: {
                popperClassName: popoverClassName || '',
                popperPlacement: placement,
              },
            }}
            max={formatDateToLocalISO(endDate || maxDate)}
            min={formatDateToLocalISO(new Date('2000-01-01'))}
            onChange={onStartDateTimePickerChange}
            required
            value={startDateTime}
          />
          {showStartNullMessage && !endDate && <span className={styles.nullMessage}>{startDateNullMessage}</span>}
        </span>
      </label>

      <label data-testid='dateRangeSelector-endLabel' className={`${styles.label} ${endDateLabelClass}`}>
        {endDateLabel && <span>{addTimeZoneToLabel(endDateLabel, endDate)}</span>}
        <span onClick={hideFilterSettings}>
          <DateTimePicker
            datePickerProps={{
              reactDatePickerProps: {
                popperClassName: popoverClassName || '',
                popperPlacement: placement,
              },
            }}
            max={endMaxDate === null ? undefined : formatDateToLocalISO(endMaxDate || maxDate)}
            min={formatDateToLocalISO(startDate || new Date('2000-01-01'))}
            onChange={onEndDateTimePickerChange}
            required={requireEnd}
            value={endDateTime}
          />
          {showEndNullMessage && <span className={styles.nullMessage}>{endDateNullMessage}</span>}
        </span>
      </label>
    </div>

    {showPresets && <div className={styles.presets}>
      <Button onClick={() => onDateRangePresetButtonClick(generateDaysAgoDate(0), null, 'today')} variant="link">
        {t('todayLabel')}
      </Button>

      <Button
        data-testid="yesterday-btn"
        onClick={() => onDateRangePresetButtonClick(
          generateDaysAgoDate(1),
          subSeconds(generateDaysAgoDate(0), 1),
          'yesterday'
        )}
        variant="link"
      >
        {t('yesterdayLabel')}
      </Button>

      <Button onClick={() => onDateRangePresetButtonClick(generateWeeksAgoDate(1), null, 'last week')} variant="link">
        {t('lastSevenDaysLabel')}
      </Button>

      <Button
        onClick={() => onDateRangePresetButtonClick(generateDaysAgoDate(30), null, 'last 30 days')}
        variant="link"
      >
        {t('lastThirtyDaysLabel')}
      </Button>

      <Button
        onClick={() => onDateRangePresetButtonClick(generateMonthsAgoDate(3), null, 'last three months')}
        variant="link"
      >
        {t('lastThreeMonthsLabel')}
      </Button>
    </div>}
    {!!filterSettings && <div>
      <button
        type='button'
        className={styles.gearButton}
        ref={settingsButtonRef}
        onClick={toggleFilterSettingsPopover}
        data-testid='settings-gear-icon'
        >
        <GearIcon title={t('settingsTitle')} />
      </button>
      <FilterSettingsControl ref={popoverRef} isOpen={filterSettingsOpen} target={settingsButtonRef} hideFilterSettings={hideFilterSettings}
        container={containerRef} popoverClassName={popoverClassName || ''}>
        {filterSettings}
      </FilterSettingsControl>
    </div>}
  </div>;
};

export default memo(DateRangeSelector);
