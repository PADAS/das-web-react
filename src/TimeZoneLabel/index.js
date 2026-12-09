import { useTranslation } from 'react-i18next';

import { getTimeZoneLabelCity } from '../utils/datetime';

import * as styles from './styles.module.scss';

const TimeZoneLabel = ({ className = '' }) => {
  const { t } = useTranslation('components', { keyPrefix: 'timeZoneLabel' });

  const city = getTimeZoneLabelCity();
  if (!city) {
    return null;
  }

  return <span className={`${styles.timeZoneLabel} ${className}`}>{t('label', { city })}</span>;
};

export default TimeZoneLabel;
