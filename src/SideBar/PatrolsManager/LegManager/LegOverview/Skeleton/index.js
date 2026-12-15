import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../../constants';

import ActivitySkeleton from '../../../Activity/Skeleton';
import DetailViewHeader from '../../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import FormFieldsSkeleton from '../../../../FormFieldsSkeleton';
import Skeleton from '../../../../../Skeleton';

import * as footerStyles from '../Footer/styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as legOverviewStyles from '../styles.module.scss';
import * as planStyles from '../Plan/styles.module.scss';
import * as styles from './styles.module.scss';

const DESKTOP_ACTION_COUNT = 3;
const FOOTER_ACTION_COUNT = 3;
const FOOTER_RIGHT_ACTION_COUNT = 2;
const SCHEMA_FORM_COUNT = 2;

const LegOverviewSkeleton = () => {
  const { t } = useTranslation('patrols', { keyPrefix: 'legOverview.header' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  return <div
    className={`${legOverviewStyles.legOverview} ${styles.legOverviewSkeleton}`}
    data-testid="legOverviewSkeleton"
  >
    <DetailViewHeader
      breadcrumbLabel={tHeader('breadcrumbNavLabel')}
      crumbs={[
        { label: t('breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` },
        { label: <Skeleton className={styles.crumb} data-testid="legOverviewSkeleton-patrolCrumb" /> },
        { label: <Skeleton className={styles.crumb} data-testid="legOverviewSkeleton-legCrumb" /> },
      ]}
      renderActions={() => <>
        <div className={headerStyles.desktopActions}>
          {Array.from({ length: DESKTOP_ACTION_COUNT }, (_, index) => <Skeleton key={index} shape="chip" />)}
        </div>

        <Skeleton shape="chip" />
      </>}
      renderTitleBar={() => <>
        <div className={headerStyles.titleBarMain}>
          <Skeleton className={styles.iconTile} />

          <Skeleton className={styles.serialNumber} />

          <div className={headerStyles.titleStack}>
            <Skeleton className={styles.title} />

            <Skeleton className={styles.subtitle} />
          </div>
        </div>

        <div className={headerStyles.pills}>
          <Skeleton className={styles.pill} />
        </div>
      </>}
    />

    <DetailViewLoader className={`${legOverviewStyles.body} ${styles.body}`}>
      <div className={planStyles.plan}>
        <div className={planStyles.section}>
          <FormFieldsSkeleton fieldCount={6} isReadOnly />
        </div>

        {Array.from({ length: SCHEMA_FORM_COUNT }, (_, index) => <div className={planStyles.section} key={index}>
          <FormFieldsSkeleton isReadOnly />
        </div>)}
      </div>

      <ActivitySkeleton />
    </DetailViewLoader>

    <div className={footerStyles.footer}>
      <div className={footerStyles.leftActions}>
        {Array.from({ length: FOOTER_ACTION_COUNT }, (_, index) => <Skeleton
          className={styles.actionButton}
          key={index}
        />)}
      </div>

      <div className={footerStyles.rightActions}>
        {Array.from({ length: FOOTER_RIGHT_ACTION_COUNT }, (_, index) => <Skeleton
          className={styles.saveButton}
          key={index}
        />)}
      </div>
    </div>
  </div>;
};

export default LegOverviewSkeleton;
