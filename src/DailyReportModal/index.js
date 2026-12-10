import { useState } from 'react';
import Button from 'react-bootstrap/Button';
import {
  setHours,
  startOfDay,
  subDays
} from 'date-fns';
import { useTranslation } from 'react-i18next';

import { getDisplayTimeZoneContext } from '../utils/datetime';
import { REPORT_EXPORT_CATEGORY, trackEventFactory } from '../utils/analytics';
import DataExportModal from '../DataExportModal';
import DateRangeSelector from '../DateRangeSelector';

import * as styles from './styles.module.scss';

const reportExportTracker = trackEventFactory(REPORT_EXPORT_CATEGORY);

const DailyReportModal = (props) => {
  const { t } = useTranslation('menu-drawer', { keyPrefix: 'dailyReportModal' });

  const today = new Date(setHours(startOfDay(new Date(), { in: getDisplayTimeZoneContext() }), 18));
  const yesterday = new Date(subDays(today, 1, { in: getDisplayTimeZoneContext() }));

  const [customEndDate, setEndDate] = useState(today);
  const [customStartDate, setStartDate] = useState(new Date(subDays(today, 1, { in: getDisplayTimeZoneContext() })));

  const setParamsForYesterday = () => {
    setStartDate(new Date(subDays(yesterday, 1, { in: getDisplayTimeZoneContext() })));
    setEndDate(yesterday);

    reportExportTracker.track('Click \'Yesterday\'s Report\' button', null);
  };

  const setParamsForToday = () => {
    setStartDate(yesterday);
    setEndDate(today);

    reportExportTracker.track('Click \'Today\'s Report\' button', null);
  };

  const handleStartDateChange = (value) => {
    setStartDate(value);

    reportExportTracker.track('Set Report Start Date');
  };

  const handleEndDateChange = (value) => {
    setEndDate(value);

    reportExportTracker.track('Set Report End Date');
  };

  return <DataExportModal
      {...props}
      params={{ before: customEndDate, since: customStartDate }}
      title={t('dataExportModalTitle')}
      url="reports/sitrep.docx"
    >
    <div className={styles.controls}>
      <Button onClick={setParamsForYesterday} type="button">{t('yesterdaysReportButton')}</Button>

      <Button onClick={setParamsForToday} type="button">{t('todaysReportButton')}</Button>
    </div>

    <DateRangeSelector
      className={styles.controls}
      endDate={customEndDate}
      gaEventSrc="Report Export"
      maxDate={today}
      onEndDateChange={handleEndDateChange}
      onStartDateChange={handleStartDateChange}
      placement="bottom"
      popoverClassName={styles.popovers}
      requireEnd
      requireStart
      startDate={customStartDate}
    />
  </DataExportModal >;
};

export default DailyReportModal;
