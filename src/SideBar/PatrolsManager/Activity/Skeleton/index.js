import Skeleton from '../../../../Skeleton';

import * as activitySectionStyles from '../../../../DetailViewComponents/ActivitySection/styles.module.scss';
import * as activityStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';
import * as summaryStatsStyles from '../SummaryStats/styles.module.scss';

const ITEM_ACTION_COUNT = 2;
const ITEM_TITLE_WIDTHS = ['5.25rem', '9.75rem', '6.75rem'];
// Each figure's label is fixed, so its placeholder takes that label's width.
const STATS = [
  { labelWidth: '3.3rem', valueWidth: '3.375rem' },
  { labelWidth: '5.0813rem', valueWidth: '1.4375rem' },
  { labelWidth: '4.575rem', valueWidth: '3.375rem' },
  { labelWidth: '3.4063rem', valueWidth: '3.25rem' },
  { labelWidth: '2.5875rem', valueWidth: '0.5625rem' },
];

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
    {STATS.map((stat, index) => <div
      className={summaryStatsStyles.statItem}
      data-testid="activitySkeleton-stat"
      key={index}
    >
      <Skeleton className={styles.statLabel} style={{ width: stat.labelWidth }} />

      <Skeleton className={styles.statValue} style={{ width: stat.valueWidth }} />
    </div>)}
  </div>

  <div className={`${activityStyles.activityList} ${styles.activityList}`}>
    {ITEM_TITLE_WIDTHS.map((titleWidth, index) => <div
      className={activitySectionStyles.listItem}
      data-testid="activitySkeleton-item"
      key={index}
    >
      <div className={activitySectionStyles.itemRow}>
        <Skeleton className={styles.itemIcon} />

        <div className={activitySectionStyles.itemDetails}>
          <span className={activitySectionStyles.itemTitle}>
            <Skeleton className={styles.itemText} style={{ width: titleWidth }} />
          </span>

          <Skeleton className={`${styles.itemText} ${styles.itemDate}`} />
        </div>

        {Array.from({ length: ITEM_ACTION_COUNT }, (_, actionIndex) => <Skeleton
          className={activitySectionStyles.itemActionButtonContainer}
          key={actionIndex}
        />)}
      </div>
    </div>)}
  </div>
</div>;

export default ActivitySkeleton;
