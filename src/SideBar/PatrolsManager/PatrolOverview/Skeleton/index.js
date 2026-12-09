import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import ActivitySkeleton from '../../Activity/Skeleton';
import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../DetailViewLoader';
import Skeleton from '../../../../Skeleton';

import * as footerStyles from '../Footer/styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as legsStyles from '../Overview/Legs/styles.module.scss';
import * as overviewStyles from '../Overview/styles.module.scss';
import * as patrolOverviewStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const DESKTOP_ACTION_COUNT = 3;
const FOOTER_ACTION_COUNT = 3;
const LEG_TABLE_COLUMN_COUNT = 5;
const OVERVIEW_TAB_KEY = 'overview';

const PatrolOverviewSkeleton = () => {
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolOverview' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  return <div
    className={`${patrolOverviewStyles.patrolOverview} ${styles.patrolOverviewSkeleton}`}
    data-testid="patrolOverviewSkeleton"
  >
    <DetailViewHeader
      breadcrumbLabel={tHeader('breadcrumbNavLabel')}
      crumbs={[
        { label: t('header.breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` },
        { label: <Skeleton className={styles.crumb} /> },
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

    <div className={patrolOverviewStyles.tabsContainer}>
      <Tabs
        activeKey={OVERVIEW_TAB_KEY}
        aria-label={t('tabsLabel')}
        className={patrolOverviewStyles.tabs}
        variant="underline"
      >
        <Tab
          as="section"
          className={patrolOverviewStyles.tab}
          eventKey={OVERVIEW_TAB_KEY}
          title={t('overviewTabTitle')}
        >
          <DetailViewLoader className={styles.loader}>
            <div className={legsStyles.legTableWrapper}>
              <table aria-hidden="true" className={legsStyles.legTable}>
                <thead>
                  <tr>
                    {Array.from({ length: LEG_TABLE_COLUMN_COUNT }, (_, index) => <th key={index}>
                      <Skeleton className={styles.legTableHeaderCell} />
                    </th>)}
                  </tr>
                </thead>

                <tbody>
                  <tr className={legsStyles.legRow}>
                    {Array.from({ length: LEG_TABLE_COLUMN_COUNT }, (_, index) => <td key={index}>
                      <Skeleton className={styles.legTableCell} />
                    </td>)}
                  </tr>
                </tbody>
              </table>
            </div>

            <Skeleton className={styles.newLegButton} shape="block" />

            <ActivitySkeleton className={overviewStyles.activity} />
          </DetailViewLoader>
        </Tab>

        <Tab disabled eventKey="history" title={t('historyTabTitle')} />
      </Tabs>
    </div>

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

export default PatrolOverviewSkeleton;
