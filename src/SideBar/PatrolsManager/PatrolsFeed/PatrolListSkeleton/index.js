import Skeleton from '../../../../Skeleton';

import * as actionsStyles from '../PatrolRow/Actions/styles.module.scss';
import * as patrolRowStyles from '../PatrolRow/styles.module.scss';
import * as styles from './styles.module.scss';

const DESKTOP_ACTION_COUNT = 2;
const DETAILS_WIDTHS = ['30%', '45%', '25%', '40%', '35%', '50%', '30%', '40%'];
const TITLE_WIDTHS = ['50%', '35%', '60%', '45%', '55%', '40%', '65%', '45%'];

// Rows borrow the patrol row's grid, so they keep its layout at every width.
const PatrolListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.patrolListSkeleton} ${className}`}
  data-testid="patrolListSkeleton"
  {...otherProps}
>
  {TITLE_WIDTHS.map((titleWidth, index) => <div
    className={`${patrolRowStyles.patrolRow} ${styles.row}`}
    data-testid="patrolListSkeleton-row"
    key={index}
  >
    <Skeleton className={patrolRowStyles.icon} shape="block" />

    <Skeleton className={`${patrolRowStyles.serialNumber} ${styles.serialNumber}`} />

    <div className={patrolRowStyles.titleRow}>
      <Skeleton style={{ width: titleWidth }} />
    </div>

    <Skeleton className={`${patrolRowStyles.details} ${styles.details}`} style={{ width: DETAILS_WIDTHS[index] }} />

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
