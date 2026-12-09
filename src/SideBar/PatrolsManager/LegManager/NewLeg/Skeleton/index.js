import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../../constants';

import DetailViewHeader from '../../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import Footer from '../Footer';
import LegFormSkeleton from '../../../LegForm/Skeleton';
import Skeleton from '../../../../../Skeleton';

import * as headerStyles from '../Header/styles.module.scss';
import * as newLegStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const NewLegSkeleton = ({ patrolId }) => {
  const { t } = useTranslation('patrols', { keyPrefix: 'newLeg.header' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  return <div className={`${newLegStyles.newLeg} ${styles.newLegSkeleton}`}>
    <DetailViewHeader
      breadcrumbLabel={tHeader('breadcrumbNavLabel')}
      crumbs={[
        { label: t('breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` },
        { label: <Skeleton className={styles.crumb} data-testid="newLegSkeleton-patrolCrumb" /> },
        { label: t('breadcrumbNewLegLabel') },
      ]}
      renderTitleBar={() => <>
        <div className={headerStyles.titleBarMain}>
          <Skeleton className={styles.iconTile} />

          <Skeleton className={styles.serialNumber} data-testid="newLegSkeleton-serialNumber" />

          <div className={headerStyles.titleStack}>
            <h2 className={headerStyles.title}>{t('title')}</h2>

            <Skeleton className={styles.subtitle} data-testid="newLegSkeleton-subtitle" />
          </div>
        </div>

        <div className={headerStyles.pills}>
          <span className={headerStyles.statePill}>{t('statePill')}</span>
        </div>
      </>}
    />

    <DetailViewLoader className={`${newLegStyles.body} ${styles.body}`}>
      <LegFormSkeleton />
    </DetailViewLoader>

    <Footer disableSaveButton patrolId={patrolId} />
  </div>;
};

export default NewLegSkeleton;
