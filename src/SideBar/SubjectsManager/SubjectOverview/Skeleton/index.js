import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import Skeleton from '../../../../Skeleton';
import SubjectsMapActionsSkeleton from '../../SubjectsMapActions/Skeleton';

import * as overviewStyles from '../Overview/styles.module.scss';
import * as subjectOverviewStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

// The track, heatmap, jump and fit to track buttons.
const MAP_ACTION_COUNT = 4;
const OVERVIEW_TAB_KEY = 'overview';

// The page's own header and tabs frame the subject's data while it loads.
const SubjectOverviewSkeleton = () => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview' });

  return <div className={subjectOverviewStyles.subjectOverview} data-testid="subjectOverviewSkeleton">
    <DetailViewHeader
      breadcrumbLabel={t('breadcrumbLabel')}
      crumbs={[
        { label: t('subjectsCrumbLabel'), to: `/${TAB_KEYS.SUBJECTS}` },
        { label: <Skeleton className={styles.crumb} /> },
      ]}
      renderActions={() => <SubjectsMapActionsSkeleton aria-hidden="true" buttonCount={MAP_ACTION_COUNT} />}
      renderTitleBar={() => <div aria-hidden="true" className={subjectOverviewStyles.titleBarMain}>
        <span className={subjectOverviewStyles.icon}>
          <Skeleton className={styles.iconImage} />
        </span>

        <div className={subjectOverviewStyles.titleStack}>
          <Skeleton className={styles.title} />

          <Skeleton className={styles.subtitle} />
        </div>
      </div>}
    />

    <div className={subjectOverviewStyles.tabsContainer}>
      <Tabs
        activeKey={OVERVIEW_TAB_KEY}
        aria-label={t('tabsLabel')}
        className={subjectOverviewStyles.tabs}
        variant="underline"
      >
        <Tab
          as="section"
          className={subjectOverviewStyles.tab}
          eventKey={OVERVIEW_TAB_KEY}
          title={t('overviewTabTitle')}
        >
          <DetailViewLoader className={styles.loader} label={t('loadingLabel')}>
            <div aria-hidden="true" className={overviewStyles.overview}>
              <section className={overviewStyles.section}>
                <h3 className={overviewStyles.sectionLabel}>{t('overview.statusTitle')}</h3>

                <dl className={overviewStyles.fields}>
                  <div className={overviewStyles.field}>
                    <dt className={overviewStyles.fieldLabel}>{t('overview.lastUpdateLabel')}</dt>

                    <dd className={overviewStyles.fieldValue}>
                      <Skeleton className={styles.lastUpdateTime} />

                      <span className={overviewStyles.location}>
                        <Skeleton className={styles.coordinates} />

                        <span className={styles.locationButton}>
                          <Skeleton className={styles.locationButtonIcon} />
                        </span>

                        <span className={styles.locationButton}>
                          <Skeleton className={styles.locationButtonIcon} />
                        </span>
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </DetailViewLoader>
        </Tab>

        <Tab disabled eventKey="links" title={t('linksTabTitle')} />

        <Tab disabled eventKey="historicalData" title={t('historicalDataTabTitle')} />
      </Tabs>
    </div>
  </div>;
};

export default SubjectOverviewSkeleton;
