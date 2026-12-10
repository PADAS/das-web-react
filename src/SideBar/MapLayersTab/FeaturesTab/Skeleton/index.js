import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../Skeleton';

import * as mapLayersStyles from '../../styles.module.scss';

const FEATURE_SET_NAME_WIDTHS = ['35%', '50%', '28%', '45%', '32%', '55%'];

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
      {FEATURE_SET_NAME_WIDTHS.map((nameWidth) => <li key={nameWidth}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <div className="Collapsible">
          <span className="Collapsible__trigger is-closed">
            <span className={mapLayersStyles.trigger}>
              <Skeleton style={{ width: nameWidth }} />
            </span>
          </span>
        </div>
      </li>)}
    </ul>
  </div>;
};

export default FeaturesTabSkeleton;
