import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../Skeleton';

import * as allSubjectsTabStyles from '../styles.module.scss';
import * as mapLayersStyles from '../../styles.module.scss';

const AllSubjectsTabSkeleton = (props) => {
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.mapLayersTab.allSubjectsTab' });

  return <div
    aria-hidden="true"
    className={allSubjectsTabStyles.allSubjectsTab}
    data-testid="allSubjectsTabSkeleton"
    {...props}
  >
    <div className={allSubjectsTabStyles.title}>
      <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

      <h5>{t('title')}</h5>
    </div>

    <Skeleton className={mapLayersStyles.toggleButton} shape="chip" />
  </div>;
};

export default AllSubjectsTabSkeleton;
