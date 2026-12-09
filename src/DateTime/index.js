import { memo } from 'react';

import { format, generateCurrentTimeZoneTitle, STANDARD_DATE_FORMAT } from '../utils/datetime';

import TimeAgo from '../TimeAgo';
import TimeZoneLabel from '../TimeZoneLabel';

import * as styles from './styles.module.scss';

const DateTime = ({ className = '', date, showElapsed = true, showTimeZone = false, suffix, ...otherProps }) => {
  if (!date) {
    return null;
  }

  const parsedDate = new Date(date);
  const dateText = format(parsedDate, STANDARD_DATE_FORMAT);
  const label = `${dateText}, ${generateCurrentTimeZoneTitle()}`;

  return <div className={`${styles.dateTime} ${className}`} data-testid="date-time" {...otherProps}>
    <span className={styles.dateLine}>
      <time
        aria-label={label}
        className={styles.date}
        dateTime={parsedDate.toISOString()}
        title={label}
      >
        {dateText}
      </time>

      {showTimeZone && <TimeZoneLabel />}
    </span>

    {showElapsed && <TimeAgo className={styles.timeAgo} date={date} suffix={suffix} />}
  </div>;
};

export default memo(DateTime);
