import { useMemo, useRef } from 'react';
import DatePicker from 'react-datepicker';
import { parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { dateIsValid, format, getCurrentLocale } from '../../utils/datetime';
import { isValidDate } from '../utils';

import MonthPicker from './MonthPicker';

import 'react-datepicker/dist/react-datepicker.css';
import * as styles from './styles.module.scss';

const Input = ({
  className,
  isOpen,
  onClick,
  // We ignore the react-datepicker internals for the keydown event and just handle the Escape ourselves.
  onKeyDown: _onKeyDown,
  ref,
  setIsOpen,
  ...otherProps
}) => {
  const { t } = useTranslation('components', { keyPrefix: 'datePicker.calendarPopper' });

  const onButtonClick = (event) => {
    setIsOpen(!isOpen);
    onClick(event);
  };

  const onButtonKeyDown = (event) => {
    if (event.key === 'Escape' && isOpen) {
      event.stopPropagation();

      setIsOpen(false);
    }
  };

  return <button
      aria-expanded={isOpen}
      aria-haspopup="dialog"
      aria-label={t('menuButtonLabel')}
      className={`${styles.menuButton} ${className}`}
      onClick={onButtonClick}
      onKeyDown={onButtonKeyDown}
      ref={ref}
      type="button"
      {...otherProps}
      title={t('menuButtonLabel')}
    >
    <div aria-hidden="true" className={`${styles.caret} ${isOpen ? styles.open : ''}`} />
  </button>;
};

const getDayClassName = () => styles.day;

// react-datepicker draws days in the browser's time zone, so a range bound
// becomes local midnight of its day in the display time zone.
const toCalendarDay = (date) => (dateIsValid(date) ? parseISO(format(date, 'yyyy-MM-dd')) : undefined);

const CalendarPopper = ({
  dateFormat = 'yyyy/MM/dd',
  disabled,
  endDate,
  isOpen,
  maxDate,
  minDate,
  onChange,
  readOnly,
  setIsOpen,
  startDate,
  value,
  ...otherProps
}) => {
  const { i18n } = useTranslation('components', { keyPrefix: 'datePicker.calendarPopper' });

  const innerRef = useRef();

  const dateLocale = getCurrentLocale(i18n.language);

  // We handle the value as a string with the yyyy-MM-dd format, but react-datepicker expects a date object so we build
  // it here.
  const selected = useMemo(() => {
    if (isValidDate(value)) {
      const [year, month, day] = value.split('-');
      return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }
    return undefined;
  }, [value]);

  // When the user picks a date, we convert back the date object provided by react-datepicker to a string.
  const onDatePickerChange = (date) => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    onChange(`${year}-${month}-${day}`);

    setIsOpen(false);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && isOpen) {
      event.stopPropagation();

      setIsOpen(false);
    }
  };

  return <DatePicker
    calendarClassName={styles.calendar}
    customInput={<Input isOpen={isOpen} setIsOpen={setIsOpen} />}
    dateFormat={dateFormat}
    dayClassName={getDayClassName}
    disabled={disabled || readOnly}
    endDate={toCalendarDay(endDate)}
    locale={dateLocale}
    maxDate={maxDate}
    minDate={minDate}
    onChange={onDatePickerChange}
    // If there is a click outside of the calendar that is not in the date picker input, we close it.
    onClickOutside={(event) => !innerRef.current?.input?.contains(event.target) && setIsOpen(false)}
    onKeyDown={onKeyDown}
    open={isOpen}
    popperClassName={styles.popper}
    popperPlacement="bottom"
    popperProps={{ strategy: 'fixed' }}
    ref={innerRef}
    renderCustomHeader={(headerProps) => <MonthPicker
      maxDate={maxDate}
      minDate={minDate}
      onKeyDown={onKeyDown}
      {...headerProps}
    />}
    selected={selected}
    showPopperArrow={false}
    startDate={toCalendarDay(startDate)}
    wrapperClassName={styles.wrapper}
    {...otherProps}
  />;
};

export default CalendarPopper;
