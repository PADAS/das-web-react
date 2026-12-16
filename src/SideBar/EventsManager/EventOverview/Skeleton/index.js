import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import FooterActionButtonSkeleton from '../../../FooterActionButtonSkeleton';
import FormFieldsSkeleton from '../../../FormFieldsSkeleton';
import Skeleton from '../../../../Skeleton';

import * as detailsSectionStyles from '../DetailsSection/styles.module.scss';
import * as footerStyles from '../Footer/styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as quickLinksStyles from '../../../../QuickLinks/styles.module.scss';
import * as reportDetailViewStyles from '../ReportDetailView/styles.module.scss';
import * as styles from './styles.module.scss';

const SECTION_LINK_COUNT = 2;

// Laid out as the event's own details, which the community page trims.
const EventOverviewSkeleton = ({
  hidePriority = false,
  hideReportedBy = false,
  isCommunity = false,
  parentCrumbs = null,
}) => {
  const { t } = useTranslation('reports', { keyPrefix: 'eventsManager.eventOverview' });
  const { t: tDetailsView } = useTranslation('details-view');

  const renderField = (fieldName, input = <Skeleton className={styles.fieldInput} shape="block" />) => <div
    className={detailsSectionStyles.field}
    data-testid={`eventOverviewSkeleton-${fieldName}Field`}
  >
    <Skeleton className={`${styles.fieldLabel} ${styles[`${fieldName}Label`]}`} />

    {input}
  </div>;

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

          {!isCommunity && <Skeleton
            className={styles.serialNumber}
            data-testid="eventOverviewSkeleton-serialNumber"
          />}

          <div className={`${headerStyles.titleStack} ${styles.titleRow}`}>
            <Skeleton className={styles.title} />

            <Skeleton className={styles.editTitleIcon} shape="block" />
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
        <div className={quickLinksStyles.sectionsWrapper}>
          <div className={detailsSectionStyles.globalDetails} data-testid="eventOverviewSkeleton-globalDetails">
            {!isCommunity && <div
              className={detailsSectionStyles.title}
              data-testid="eventOverviewSkeleton-detailsTitle"
            >
              <Skeleton className={styles.sectionTitleIcon} />

              <Skeleton className={styles.sectionTitle} />
            </div>}

            <div className={detailsSectionStyles.container}>
              {(!hideReportedBy || !hidePriority) && <div className={detailsSectionStyles.row}>
                {!hideReportedBy && renderField('reportedBy')}

                {!hidePriority && renderField('priority')}
              </div>}

              <div className={detailsSectionStyles.row}>
                {renderField('location')}

                <div className={detailsSectionStyles.dateTimeFields}>
                  {renderField('date', <Skeleton className={styles.dateInput} shape="block" />)}

                  {renderField('time', <Skeleton className={styles.timeInput} shape="block" />)}
                </div>
              </div>
            </div>
          </div>

          <div className={detailsSectionStyles.schemaFormSkeleton}>
            <FormFieldsSkeleton />
          </div>
        </div>
      </div>
    </DetailViewLoader>

    <div className={footerStyles.footer}>
      <div className={footerStyles.leftActions}>
        <FooterActionButtonSkeleton label={tDetailsView('addNoteButton')} />

        <FooterActionButtonSkeleton label={tDetailsView('addAttachmentButton')} />

        {!isCommunity && <FooterActionButtonSkeleton
          data-testid="eventOverviewSkeleton-addEventButton"
          label={tDetailsView('addReportButtonTitle')}
        />}
      </div>

      <div className={footerStyles.rightActions}>
        <FooterActionButtonSkeleton
          data-testid="eventOverviewSkeleton-saveButton"
          hasIcon={false}
          hasMenuToggle={!isCommunity}
          label={t('footer.saveButton')}
        />
      </div>
    </div>
  </div>;
};

export default EventOverviewSkeleton;
