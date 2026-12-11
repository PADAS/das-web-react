import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../DetailViewLoader';
import Footer from '../Footer';
import LegFormSkeleton from '../../LegForm/Skeleton';
import Skeleton from '../../../../Skeleton';

import * as headerStyles from '../Header/styles.module.scss';
import * as newPatrolStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const NewPatrolSkeleton = () => {
  const { t } = useTranslation('patrols', { keyPrefix: 'newPatrol.header' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  return <div className={`${newPatrolStyles.newPatrol} ${styles.newPatrolSkeleton}`}>
    <DetailViewHeader
      breadcrumbLabel={tHeader('breadcrumbNavLabel')}
      crumbs={[
        { label: t('breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` },
        { label: t('breadcrumbNewPatrolLabel') },
      ]}
      renderTitleBar={() => <>
        <div className={headerStyles.titleBarMain}>
          <Skeleton className={styles.iconTile} />

          <div className={headerStyles.titleStack}>
            <Skeleton className={styles.title} />
          </div>
        </div>

        <div className={headerStyles.pills}>
          <span className={headerStyles.statePill}>{t('statePill')}</span>
        </div>
      </>}
    />

    <DetailViewLoader className={`${newPatrolStyles.body} ${styles.body}`}>
      <LegFormSkeleton isFirstLeg />
    </DetailViewLoader>

    <Footer disableSaveButton />
  </div>;
};

export default NewPatrolSkeleton;
