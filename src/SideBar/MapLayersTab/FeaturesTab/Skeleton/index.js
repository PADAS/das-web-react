import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../Skeleton';

import * as mapLayersStyles from '../../styles.module.scss';
import * as styles from './styles.module.scss';

const FEATURE_SET_NAME_WIDTHS = ['5rem', '10rem', '6rem', '5.25rem', '2.25rem', '8rem', '3rem', '8.5rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;

// The real rows' Collapsible classes give each placeholder row their size.
const FeaturesTabSkeleton = (props) => {
  const { t } = useTranslation('layers', { keyPrefix: 'layerList' });

  return <div aria-hidden="true" data-testid="featuresTabSkeleton" {...props}>
    <div className={mapLayersStyles.allCheckboxWrapper}>
      <span className={mapLayersStyles.label}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        {t('allFeaturesCheckboxLabel')}
      </span>
    </div>

    <ul className={mapLayersStyles.list}>
      {Array.from({ length: ROW_COUNT }, (_, index) => <li key={index}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <div className="Collapsible">
          <span className="Collapsible__trigger is-closed">
            <span className={mapLayersStyles.trigger}>
              <Skeleton
                className={styles.featureSetName}
                style={{ width: FEATURE_SET_NAME_WIDTHS[index % FEATURE_SET_NAME_WIDTHS.length] }}
              />
            </span>
          </span>
        </div>
      </li>)}
    </ul>
  </div>;
};

export default FeaturesTabSkeleton;
