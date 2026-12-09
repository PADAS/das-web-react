import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import FormFieldsSkeleton from '../../../FormFieldsSkeleton';
import Skeleton from '../../../../Skeleton';

import * as detailsSectionStyles from '../DetailsSection/styles.module.scss';
import * as footerStyles from '../Footer/styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as quickLinksStyles from '../../../../QuickLinks/styles.module.scss';
import * as reportDetailViewStyles from '../ReportDetailView/styles.module.scss';
import * as styles from './styles.module.scss';

const FOOTER_ACTION_COUNT = 3;
const SECTION_LINK_COUNT = 2;

const EventOverviewSkeleton = ({ isCommunity = false, parentCrumbs = null }) => {
  const { t } = useTranslation('reports', { keyPrefix: 'eventsManager.eventOverview' });

  return <div
    className={`${reportDetailViewStyles.reportDetailView} ${isCommunity ? reportDetailViewStyles.community : ''} ${
      styles.eventOverviewSkeleton
    }`}
    data-testid="eventOverviewSkeleton"
  >
    <DetailViewHeader
      breadcrumbLabel={t('header.breadcrumbNavLabel')}
      crumbs={[
        ...(parentCrumbs ?? [{ label: t('header.breadcrumbEventsLabel'), to: `/${TAB_KEYS.EVENTS}` }]),
        { label: <Skeleton className={styles.crumb} /> },
      ]}
      hasTopBar={!isCommunity}
      renderActions={() => <>
        <div className={headerStyles.desktopActions}>
          <Skeleton shape="chip" />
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

        {!isCommunity && <div className={headerStyles.pills}>
          <Skeleton className={styles.pill} />
        </div>}
      </>}
    />

    <DetailViewLoader className={`${reportDetailViewStyles.body} ${styles.body}`} label={t('loadingLabel')}>
      {!isCommunity && <div
        className={`${quickLinksStyles.navigationBar} ${reportDetailViewStyles.navigationBar}`}
        data-testid="eventOverviewSkeleton-sectionLinks"
      >
        {Array.from({ length: SECTION_LINK_COUNT }, (_, index) => <div className={quickLinksStyles.anchor} key={index}>
          <Skeleton className={styles.sectionLinkIcon} />

          <Skeleton className={styles.sectionLinkLabel} />
        </div>)}
      </div>}

      <div className={reportDetailViewStyles.content}>
        <div className={detailsSectionStyles.globalDetails}>
          <div className={detailsSectionStyles.title}>
            <Skeleton className={styles.sectionTitleIcon} />

            <Skeleton className={styles.sectionTitle} />
          </div>

          <FormFieldsSkeleton />
        </div>

        <div className={detailsSectionStyles.section}>
          <FormFieldsSkeleton />
        </div>
      </div>
    </DetailViewLoader>

    <div className={footerStyles.footer}>
      <div className={footerStyles.leftActions}>
        {Array.from({ length: FOOTER_ACTION_COUNT }, (_, index) => <Skeleton
          className={styles.actionButton}
          key={index}
        />)}
      </div>

      <div className={footerStyles.rightActions}>
        <Skeleton className={styles.saveButton} />
      </div>
    </div>
  </div>;
};

export default EventOverviewSkeleton;
