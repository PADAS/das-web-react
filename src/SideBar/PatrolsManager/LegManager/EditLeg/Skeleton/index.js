import { useTranslation } from 'react-i18next';

import { isPatrolSegmentAPause } from '../../../../../utils/patrols';
import { TAB_KEYS } from '../../../../../constants';

import DetailViewHeader from '../../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import Footer from '../Footer';
import LegFormSkeleton from '../../../LegForm/Skeleton';
import Skeleton from '../../../../../Skeleton';

import * as editLegStyles from '../styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as styles from './styles.module.scss';

// A patrol already in the store lays the form out as the leg's own.
const EditLegSkeleton = ({ legId, patrol, patrolId }) => {
  const { t } = useTranslation('patrols', { keyPrefix: 'editLeg.header' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  const patrolSegment = patrol?.patrol_segments.find((patrolSegment) => patrolSegment.id === legId);

  return <div className={`${editLegStyles.editLeg} ${styles.editLegSkeleton}`}>
    <DetailViewHeader
      breadcrumbLabel={tHeader('breadcrumbNavLabel')}
      crumbs={[
        { label: t('breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` },
        { label: <Skeleton className={styles.crumb} data-testid="editLegSkeleton-patrolCrumb" /> },
        { label: <Skeleton className={styles.legCrumb} data-testid="editLegSkeleton-legCrumb" /> },
      ]}
      renderTitleBar={() => <>
        <div className={headerStyles.titleBarMain}>
          <Skeleton className={styles.iconTile} />

          <Skeleton className={styles.serialNumber} data-testid="editLegSkeleton-serialNumber" />

          <div className={headerStyles.titleStack}>
            <Skeleton className={styles.title} />

            <Skeleton className={styles.subtitle} data-testid="editLegSkeleton-subtitle" />
          </div>
        </div>

        <div className={headerStyles.pills}>
          <Skeleton className={styles.pill} />
        </div>
      </>}
    />

    <DetailViewLoader className={`${editLegStyles.body} ${styles.body}`}>
      <LegFormSkeleton
        isFirstLeg={!!patrolSegment && patrolSegment === patrol.patrol_segments[0]}
        isPause={isPatrolSegmentAPause(patrolSegment)}
      />
    </DetailViewLoader>

    <Footer disableSaveButton legId={legId} patrolId={patrolId} />
  </div>;
};

export default EditLegSkeleton;
