import FeedListItem from '../../FeedListItem';
import Skeleton from '../../Skeleton';

import * as patrolListItemStyles from '../../PatrolListItem/styles.module.scss';
import * as styles from './styles.module.scss';

const DETAILS_WIDTHS = ['7.75rem', '3.5rem', '4.75rem', '6.25rem', '3.5rem', '4.75rem', '3.5rem', '3.75rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;
const TITLE_WIDTHS = ['100%', '40%', '65%', '95%', '25%', '55%', '100%', '35%'];

// Rows are real feed list items, so they keep their height at every width.
const PatrolListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.patrolListSkeleton} ${className}`}
  data-testid="patrolListSkeleton"
  {...otherProps}
>
  {Array.from({ length: ROW_COUNT }, (_, index) => <FeedListItem
    aria-hidden="true"
    Component="div"
    ControlsComponent={<div className={patrolListItemStyles.controls}>
      <Skeleton className={styles.trackControl} />

      <Skeleton className={styles.jumpControl} shape="chip" />

      <Skeleton className={patrolListItemStyles.patrolMenu} shape="chip" />
    </div>}
    data-testid="patrolListSkeleton-row"
    DateComponent={<div className={`${patrolListItemStyles.statusInfo} ${styles.statusInfo}`}>
      <Skeleton className={styles.stateTitle} />

      <Skeleton className={styles.date} />
    </div>}
    IconComponent={<Skeleton className={styles.icon} shape="block" />}
    key={index}
    themeColor="transparent"
    TitleComponent={<>
      <Skeleton className={`${patrolListItemStyles.serialNumber} ${styles.serialNumber}`} />

      <div className={styles.titleLines}>
        <Skeleton className={styles.title} style={{ width: TITLE_WIDTHS[index % TITLE_WIDTHS.length] }} />

        <Skeleton className={styles.details} style={{ width: DETAILS_WIDTHS[index % DETAILS_WIDTHS.length] }} />
      </div>
    </>}
  />)}
</div>;

export default PatrolListSkeleton;
