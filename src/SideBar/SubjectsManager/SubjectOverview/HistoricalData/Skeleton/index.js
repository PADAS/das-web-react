import { useTranslation } from 'react-i18next';

import { SUBJECT_OBSERVATIONS_PAGE_SIZE } from '../../../../../ducks/observations';

import Skeleton from '../../../../../Skeleton';

import * as historicalDataStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

// The first, previous, next and last page buttons.
const PAGE_BUTTON_COUNT = 4;

// The readings a device reports are unknown until its observations load, so
// only the columns every subject has stand in.
const HistoricalDataSkeleton = ({ className = '', hasLocationColumn = true, ...otherProps }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview.historicalData' });

  return <div
    className={`${styles.historicalDataSkeleton} ${className}`}
    data-testid="historicalDataSkeleton"
    {...otherProps}
  >
    <div className={historicalDataStyles.tableWrapper}>
      <table className={historicalDataStyles.table}>
        <thead>
          <tr>
            <th>{t('observedByColumnTitle')}</th>

            <th>{t('timeColumnTitle')}</th>

            {hasLocationColumn && <th>{t('locationColumnTitle')}</th>}
          </tr>
        </thead>

        <tbody>
          {Array.from({ length: SUBJECT_OBSERVATIONS_PAGE_SIZE }, (_, index) => <tr key={index}>
            <td>
              <Skeleton className={`${styles.text} ${styles.observedBy}`} />
            </td>

            <td className={historicalDataStyles.timeColumn}>
              <Skeleton className={`${styles.text} ${styles.time}`} />
            </td>

            {hasLocationColumn && <td className={historicalDataStyles.locationColumn}>
              <Skeleton className={`${styles.text} ${styles.location}`} />
            </td>}
          </tr>)}
        </tbody>
      </table>
    </div>

    <div className={historicalDataStyles.pagination}>
      <Skeleton className={`${styles.text} ${styles.pageLabel}`} />

      {Array.from({ length: PAGE_BUTTON_COUNT }, (_, index) => <Skeleton key={index} shape="chip" />)}
    </div>
  </div>;
};

export default HistoricalDataSkeleton;
