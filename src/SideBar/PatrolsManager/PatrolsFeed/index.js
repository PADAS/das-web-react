import { lazy, memo, Suspense, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { PATROLS_FEED_CATEGORY, TrackerContext, trackEventFactory } from '../../../utils/analytics';
import { selectPatrolsFeedMappedFromStore } from '../../../selectors/patrols';
import { sortPatrolList } from '../../../utils/patrols';
import { TAB_KEYS } from '../../../constants';
import useFeedTableView, { useIsListReturning } from '../../../FeedTable/useFeedTableView';
import useFetchPatrolsFeed from '../../useFetchPatrolsFeed';

import DetailViewLoader from '../DetailViewLoader';
import FeedTableSkeleton, { PATROLS_TABLE_COLUMNS } from '../../../FeedTable/FeedTableSkeleton';
import Filters from './Filters';
import PatrolListSkeleton from './PatrolListSkeleton';
import PatrolRow from './PatrolRow';
import { ScrollRestoration } from '../../../SidebarScrollContext';

import * as styles from './styles.module.scss';

const PatrolsTable = lazy(() => import('../../../FeedTable/PatrolsTable'));

const patrolsFeedTracker = trackEventFactory(PATROLS_FEED_CATEGORY);

const PatrolsFeed = () => {
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolsFeed' });

  const { isTableView } = useFeedTableView();
  const isListReturning = useIsListReturning(isTableView);

  const [tableToolbarContainer, setTableToolbarContainer] = useState(null);
  const { loadingPatrolsFeed } = useFetchPatrolsFeed();

  const patrolsFeedMappedFromStore = useSelector(selectPatrolsFeedMappedFromStore);

  const patrols = useMemo(() => sortPatrolList(patrolsFeedMappedFromStore), [patrolsFeedMappedFromStore]);

  return <TrackerContext.Provider value={patrolsFeedTracker}>
    <div className={`${styles.patrolsFeed} ${isTableView ? styles.tableView : ''} ${
      isListReturning ? styles.listReturning : ''
    }`}>
      <Filters
        resultCount={patrols.length}
        summaryActionsRef={isTableView ? setTableToolbarContainer : undefined}
      />

      {isTableView && <Suspense fallback={<DetailViewLoader className={styles.loader}>
        <FeedTableSkeleton columns={PATROLS_TABLE_COLUMNS} />
      </DetailViewLoader>}>
        <PatrolsTable loading={loadingPatrolsFeed} patrols={patrols} toolbarContainer={tableToolbarContainer} />
      </Suspense>}

      {!isTableView && loadingPatrolsFeed && <DetailViewLoader className={styles.loader}>
        <PatrolListSkeleton />
      </DetailViewLoader>}

      {!isTableView && !loadingPatrolsFeed && patrols.length === 0 && <p className={styles.emptyStateMessage}>
        {t('emptyStateMessage')}
      </p>}

      {!isTableView && !loadingPatrolsFeed && patrols.length > 0 && <ScrollRestoration
        aria-label={t('patrolListLabel')}
        className={styles.patrolList}
        Component="ul"
        namespace={TAB_KEYS.PATROLS}
      >
        {patrols.map((patrol) => <PatrolRow key={patrol.id} patrol={patrol} />)}
      </ScrollRestoration>}
    </div>
  </TrackerContext.Provider>;
};

export default memo(PatrolsFeed);
