import Skeleton from '../../../../Skeleton';

import * as activityStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';
import * as summaryStatsStyles from '../SummaryStats/styles.module.scss';

const STAT_COUNT = 5;

const ActivitySkeleton = ({ className = '', ...otherProps }) => <div
  className={`${activityStyles.activity} ${styles.activitySkeleton} ${className}`}
  {...otherProps}
>
  <div className={activityStyles.header}>
    <Skeleton className={styles.heading} />

    <div className={activityStyles.headerActions}>
      <Skeleton className={styles.timeLabel} />

      <Skeleton shape="chip" />

      <Skeleton className={styles.expandAllButton} shape="block" />
    </div>
  </div>

  <div className={summaryStatsStyles.summaryStats}>
    {Array.from({ length: STAT_COUNT }, (_, index) => <div
      className={summaryStatsStyles.statItem}
      data-testid="activitySkeleton-stat"
      key={index}
    >
      <Skeleton className={styles.statLabel} />

      <Skeleton className={styles.statValue} />
    </div>)}
  </div>
</div>;

export default ActivitySkeleton;
