import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../Skeleton';

import * as mapLayersStyles from '../../styles.module.scss';
import * as styles from './styles.module.scss';

const ANALYZER_NAME_WIDTHS = ['40%', '55%', '30%', '50%', '35%', '45%'];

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
      {ANALYZER_NAME_WIDTHS.map((nameWidth) => <li key={nameWidth}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <span className={mapLayersStyles.analyzerTitle}>
          <span className={`${mapLayersStyles.analyzersName} ${styles.analyzerName}`}>
            <Skeleton className={styles.analyzerIcon} />

            <Skeleton style={{ width: nameWidth }} />
          </span>

          <Skeleton className={styles.jumpButton} />
        </span>
      </li>)}
    </ul>
  </div>;
};

export default AnalyzersTabSkeleton;
