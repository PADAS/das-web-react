import { memo } from 'react';

import { DATE_TIME_ELEMENT_INPUT_TYPES } from '../../../utils/form-schemas/constants';
import { addTimeZoneToLabel, dateIsValid, format, parseDisplayDateTime } from '../../../utils/datetime';
import useFormElementDomId from '../../utils/useFormElementDomId';

import DatePicker, { EMPTY_DATE_VALUE } from '../../../DatePicker';
import DateTimePicker, { EMPTY_DATE_TIME_VALUE } from '../../../DateTimePicker';
import TimePicker, { EMPTY_TIME_VALUE } from '../../../TimePicker';

import * as styles from './styles.module.scss';

const DateInput = ({ onChange, value, ...otherProps }) => <DatePicker
  onChange={(newDate) => onChange(newDate === EMPTY_DATE_VALUE ? undefined : newDate)}
  value={value || EMPTY_DATE_VALUE}
  {...otherProps}
/>;

const DateTimeInput = ({ onChange, value, ...otherProps }) => {
  const [dateValue, timeValue] = (value || EMPTY_DATE_TIME_VALUE).split('T');

  const [hourValue = '', minuteValue = ''] = timeValue.split(':');
  const timeValueWithoutSecondsAndOffset = `${hourValue}:${minuteValue}`;

  const onDateTimePickerChange = (newDateTime) => {
    if (newDateTime === EMPTY_DATE_TIME_VALUE) {
      onChange(undefined);
    } else {
      // JSON schema date time format expects the date time with seconds and timezone offset. A valid date time is
      // written from its instant, so a time the clocks skip moves forward with the right offset.
      const newInstant = parseDisplayDateTime(newDateTime);
      if (dateIsValid(newInstant)) {
        onChange(format(newInstant, 'yyyy-MM-dd\'T\'HH:mm:ssxxx'));
      } else {
        // Otherwise keep the typed value with the offset of its date, else of now.
        const [newDateValue] = newDateTime.split('T');
        const newDate = parseDisplayDateTime(newDateValue);
        const newOffset = format(dateIsValid(newDate) ? newDate : new Date(), 'xxx');
        onChange(`${newDateTime}:00${newOffset}`);
      }
    }
  };

  return <DateTimePicker
    className={styles.dateTimePicker}
    datePickerProps={{ className: styles.datePicker }}
    onChange={onDateTimePickerChange}
    value={`${dateValue}T${timeValueWithoutSecondsAndOffset}`}
    {...otherProps}
  />;
};

const TimeInput = ({ onChange, value, ...otherProps }) => {
  const [hourValue = '', minuteValue = ''] = (value || EMPTY_TIME_VALUE).split(':');
  const timeValueWithoutSecondsAndOffset = `${hourValue}:${minuteValue}`;

  const onTimePickerChange = (newTime) => {
    if (newTime === EMPTY_TIME_VALUE) {
      onChange(undefined);
    } else {
      // JSON schema time format expects the time with seconds and timezone offset.
      const timeWithSecondsAndOffset = `${newTime}:00${format(new Date(), 'xxx')}`;
      onChange(timeWithSecondsAndOffset);
    }
  };

  return <TimePicker onChange={onTimePickerChange} value={timeValueWithoutSecondsAndOffset} {...otherProps} />;
};

const INPUTS = {
  [DATE_TIME_ELEMENT_INPUT_TYPES.DATE]: DateInput,
  [DATE_TIME_ELEMENT_INPUT_TYPES.DATE_TIME]: DateTimeInput,
  [DATE_TIME_ELEMENT_INPUT_TYPES.TIME]: TimeInput,
};

const DateTime = ({ details, error, formElementId, onFieldChange, readOnly, value = '' }) => {
  const domId = useFormElementDomId(formElementId);

  const Input = INPUTS[details.inputType];

  const hasError = !!error;

  return <div
      className={styles.dateTime}
      data-testid={`schema-form-date-time-field-${formElementId}`}
    >
    <div className={`${styles.label} ${hasError ? styles.error : ''}`}>
      <span className={styles.labelText} id={`${domId}-label`}>
        {details.inputType === DATE_TIME_ELEMENT_INPUT_TYPES.DATE
          ? details.label
          : addTimeZoneToLabel(details.label, details.inputType === DATE_TIME_ELEMENT_INPUT_TYPES.DATE_TIME ? value : undefined)}

        {details.isRequired && <span aria-hidden="true"> *</span>}
      </span>

      <Input
        aria-describedby={`${domId}-description`}
        aria-errormessage={hasError ? `${domId}-description` : undefined}
        aria-invalid={hasError ? 'true' : 'false'}
        aria-labelledby={`${domId}-label`}
        aria-required={details.isRequired}
        data-testid={`schemaForm-field-dateTime-${formElementId}`}
        id={domId}
        onChange={(value) => onFieldChange(formElementId, value)}
        readOnly={readOnly}
        value={value}
      />
    </div>

    <p
      className={`${styles.description} ${hasError ? styles.error : ''}`}
      id={`${domId}-description`}
    >
      {error?.message || details.description}
    </p>
  </div>;
};

export default memo(DateTime);
