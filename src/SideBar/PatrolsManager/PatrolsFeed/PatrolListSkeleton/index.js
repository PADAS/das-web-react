import Skeleton from '../../../../Skeleton';

import * as actionsStyles from '../PatrolRow/Actions/styles.module.scss';
import * as patrolRowStyles from '../PatrolRow/styles.module.scss';
import * as styles from './styles.module.scss';

const DESKTOP_ACTION_COUNT = 2;
const DETAILS_WIDTHS = ['7.75rem', '3.5rem', '5.75rem', '7rem', '4.75rem', '3.5rem', '6.25rem', '7rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;
const TITLE_WIDTHS = ['100%', '45%', '70%', '95%', '30%', '60%', '100%', '60%'];

// Rows borrow the patrol row's grid, so they keep its layout at every width.
const PatrolListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.patrolListSkeleton} ${className}`}
  data-testid="patrolListSkeleton"
  {...otherProps}
>
  {Array.from({ length: ROW_COUNT }, (_, index) => <div
    className={`${patrolRowStyles.patrolRow} ${styles.row}`}
    data-testid="patrolListSkeleton-row"
    key={index}
  >
    <Skeleton className={patrolRowStyles.icon} shape="block" />

    <Skeleton className={`${patrolRowStyles.serialNumber} ${styles.serialNumber}`} />

    <div className={patrolRowStyles.titleRow}>
      <Skeleton className={styles.title} style={{ width: TITLE_WIDTHS[index % TITLE_WIDTHS.length] }} />
    </div>

    <Skeleton className={`${patrolRowStyles.details} ${styles.details}`} style={{
      width: DETAILS_WIDTHS[index % DETAILS_WIDTHS.length],
    }} />

    <div className={patrolRowStyles.status}>
      <Skeleton className={styles.statusTitle} />

      <Skeleton className={styles.statusDate} />
    </div>

    <div className={patrolRowStyles.actions}>
      <div className={actionsStyles.desktopActions}>
        {Array.from({ length: DESKTOP_ACTION_COUNT }, (_, actionIndex) => <Skeleton key={actionIndex} shape="chip" />)}
      </div>

      <Skeleton shape="chip" />
    </div>
  </div>)}
</div>;

export default PatrolListSkeleton;
