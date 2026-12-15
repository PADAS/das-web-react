import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../Skeleton';

import * as mapLayersStyles from '../../styles.module.scss';
import * as styles from './styles.module.scss';

const ANALYZER_NAME_WIDTHS = ['12.5rem', '6.5rem', '4.5rem', '8rem', '13.5rem', '6rem', '4rem', '9rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;

const AnalyzersTabSkeleton = (props) => {
  const { t } = useTranslation('layers', { keyPrefix: 'layerList' });

  return <div aria-hidden="true" data-testid="analyzersTabSkeleton" {...props}>
    <div className={mapLayersStyles.allCheckboxWrapper}>
      <span className={mapLayersStyles.label}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        {t('allAnalyzersCheckboxLabel')}
      </span>
    </div>

    <ul className={`${mapLayersStyles.list} ${mapLayersStyles.itemList} ${mapLayersStyles.compressed}`}>
      {Array.from({ length: ROW_COUNT }, (_, index) => <li key={index}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <span className={mapLayersStyles.analyzerTitle}>
          <span className={`${mapLayersStyles.analyzersName} ${styles.analyzerName}`}>
            <Skeleton className={styles.analyzerIcon} />

            <Skeleton
              className={styles.analyzerNameBar}
              style={{ width: ANALYZER_NAME_WIDTHS[index % ANALYZER_NAME_WIDTHS.length] }}
            />
          </span>

          <Skeleton className={styles.jumpButton} />
        </span>
      </li>)}
    </ul>
  </div>;
};

export default AnalyzersTabSkeleton;
