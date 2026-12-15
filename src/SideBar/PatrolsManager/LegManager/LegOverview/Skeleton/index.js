import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../../constants';

import ActivitySkeleton from '../../../Activity/Skeleton';
import DetailViewHeader from '../../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import FooterActionButtonSkeleton from '../../../../FooterActionButtonSkeleton';
import SchemaSummarySkeleton from '../Plan/SchemaSummarySkeleton';
import Skeleton from '../../../../../Skeleton';

import * as footerStyles from '../Footer/styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as legOverviewStyles from '../styles.module.scss';
import * as planStyles from '../Plan/styles.module.scss';
import * as staticFieldsStyles from '../Plan/StaticFields/styles.module.scss';
import * as styles from './styles.module.scss';

const DESKTOP_ACTION_COUNT = 3;
const FOOTER_RIGHT_ACTION_COUNT = 2;
const LOCATION_ACTION_COUNT = 2;

const LegOverviewSkeleton = () => {
  const { t } = useTranslation('patrols', { keyPrefix: 'legOverview.header' });
  const { t: tDetailsView } = useTranslation('details-view');
  const { t: tFooter } = useTranslation('patrols', { keyPrefix: 'legOverview.footer' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  const renderField = (labelClassName, value) => <div className={`${staticFieldsStyles.field} ${styles.field}`}>
    <Skeleton className={`${styles.fieldLabel} ${labelClassName}`} />

    <div className={`${staticFieldsStyles.fieldValue} ${styles.field}`}>{value}</div>
  </div>;

  const renderSubject = (nameClassName) => <span className={staticFieldsStyles.subject}>
    <Skeleton className={styles.subjectIcon} />

    <Skeleton className={`${styles.fieldValue} ${nameClassName}`} />
  </span>;

  const renderTime = () => <>
    <Skeleton className={`${styles.fieldValue} ${styles.time}`} />

    <span className={staticFieldsStyles.location}>
      <Skeleton className={styles.coordinates} />

      {Array.from({ length: LOCATION_ACTION_COUNT }, (_, index) => <Skeleton
        className={styles.locationButton}
        key={index}
      />)}
    </span>
  </>;

  return <div
    className={`${legOverviewStyles.legOverview} ${styles.legOverviewSkeleton}`}
    data-testid="legOverviewSkeleton"
  >
    <DetailViewHeader
      breadcrumbLabel={tHeader('breadcrumbNavLabel')}
      crumbs={[
        { label: t('breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` },
        { label: <Skeleton className={styles.crumb} data-testid="legOverviewSkeleton-patrolCrumb" /> },
        { label: <Skeleton className={styles.legCrumb} data-testid="legOverviewSkeleton-legCrumb" /> },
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
        <div className={planStyles.section} data-testid="legOverviewSkeleton-staticFields">
          <div className={staticFieldsStyles.staticFields}>
            <div className={staticFieldsStyles.columns}>
              <div className={staticFieldsStyles.column}>{renderField(styles.startLabel, renderTime())}</div>

              <div className={staticFieldsStyles.column}>{renderField(styles.endLabel, renderTime())}</div>
            </div>

            <div className={staticFieldsStyles.columns}>
              <div className={staticFieldsStyles.column}>
                {renderField(styles.teamLabel, <Skeleton className={`${styles.fieldValue} ${styles.team}`} />)}

                {renderField(styles.teamMembersLabel, renderSubject(styles.teamMember))}
              </div>

              <div className={staticFieldsStyles.column}>
                {renderField(styles.teamLeadLabel, renderSubject(styles.teamLead))}

                {renderField(styles.assetsLabel, renderSubject(styles.asset))}
              </div>
            </div>
          </div>
        </div>

        <SchemaSummarySkeleton />
      </div>

      <ActivitySkeleton />
    </DetailViewLoader>

    <div className={footerStyles.footer}>
      <div className={footerStyles.leftActions}>
        <FooterActionButtonSkeleton label={tDetailsView('addNoteButton')} />

        <FooterActionButtonSkeleton label={tDetailsView('addAttachmentButton')} />

        <FooterActionButtonSkeleton label={tFooter('addEventButtonText')} />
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
