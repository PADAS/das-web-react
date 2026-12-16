import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import ActivitySkeleton from '../../Activity/Skeleton';
import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../DetailViewLoader';
import FooterActionButtonSkeleton from '../../../FooterActionButtonSkeleton';
import Skeleton from '../../../../Skeleton';

import * as footerStyles from '../Footer/styles.module.scss';
import * as headerStyles from '../Header/styles.module.scss';
import * as legsStyles from '../Overview/Legs/styles.module.scss';
import * as overviewStyles from '../Overview/styles.module.scss';
import * as patrolOverviewStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const DESKTOP_ACTION_COUNT = 3;
const LEG_ACTION_COUNT = 2;
const OVERVIEW_TAB_KEY = 'overview';

const PatrolOverviewSkeleton = () => {
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolOverview' });
  const { t: tDetailsView } = useTranslation('details-view');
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
              <table aria-hidden="true" className={`${legsStyles.legTable} ${styles.legTable}`}>
                <thead>
                  <tr>
                    <th>
                      <Skeleton className={`${styles.tableText} ${styles.legNumberHeader}`} />
                    </th>

                    <th className={legsStyles.patrolTypeColumn}>
                      <Skeleton className={`${styles.tableText} ${styles.patrolTypeHeader}`} />
                    </th>

                    <th colSpan={3}>
                      <Skeleton className={`${styles.tableText} ${styles.startAndEndHeader}`} />
                    </th>

                    <th className={legsStyles.teamColumn}>
                      <Skeleton className={`${styles.tableText} ${styles.teamHeader}`} />
                    </th>

                    <th />
                  </tr>
                </thead>

                <tbody>
                  <tr className={legsStyles.legRow}>
                    <td className={legsStyles.legNumberColumn}>
                      <Skeleton className={`${styles.tableText} ${styles.legNumber}`} />
                    </td>

                    <td className={legsStyles.patrolTypeColumn}>
                      <Skeleton className={`${styles.tableText} ${styles.patrolType}`} />

                      <span className={legsStyles.secondaryLine}>
                        <Skeleton className={styles.statePill} />
                      </span>
                    </td>

                    <td className={legsStyles.startColumn}>
                      <Skeleton className={`${styles.tableText} ${styles.legDate}`} />
                    </td>

                    <td className={legsStyles.dateSeparatorColumn} />

                    <td className={legsStyles.endColumn} />

                    <td className={legsStyles.teamColumn}>
                      <Skeleton className={`${styles.tableText} ${styles.team}`} />
                    </td>

                    <td className={legsStyles.legActionsColumn}>
                      <div className={legsStyles.legActions}>
                        {Array.from({ length: LEG_ACTION_COUNT }, (_, index) => <Skeleton
                          className={styles.legAction}
                          key={index}
                        />)}
                      </div>
                    </td>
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
        <FooterActionButtonSkeleton label={tDetailsView('addNoteButton')} />

        <FooterActionButtonSkeleton label={tDetailsView('addAttachmentButton')} />

        <FooterActionButtonSkeleton label={t('footer.addEventButtonText')} />
      </div>

      <div className={footerStyles.rightActions}>
        <FooterActionButtonSkeleton hasIcon={false} label={t('footer.saveButton')} />
      </div>
    </div>
  </div>;
};

export default PatrolOverviewSkeleton;
