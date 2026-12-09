import Skeleton from '../../../../Skeleton';

import * as actionsStyles from '../EventRow/Actions/styles.module.scss';
import * as eventRowStyles from '../EventRow/styles.module.scss';
import * as styles from './styles.module.scss';

const DETAILS_WIDTHS = ['20%', '45%', '30%', '50%', '25%', '40%', '35%', '45%'];
const TITLE_WIDTHS = ['55%', '40%', '65%', '45%', '60%', '35%', '50%', '70%'];

// Rows borrow the event row's grid, so they keep its layout at every width.
const EventListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.eventListSkeleton} ${className}`}
  data-testid="eventListSkeleton"
  {...otherProps}
>
  {TITLE_WIDTHS.map((titleWidth, index) => <div
    className={`${eventRowStyles.eventRow} ${styles.row}`}
    data-testid="eventListSkeleton-row"
    key={index}
  >
    <Skeleton className={eventRowStyles.icon} shape="block" />

    <Skeleton className={`${eventRowStyles.serialNumber} ${styles.serialNumber}`} />

    <div className={eventRowStyles.titleRow}>
      <Skeleton style={{ width: titleWidth }} />
    </div>

    <Skeleton className={`${eventRowStyles.details} ${styles.details}`} style={{ width: DETAILS_WIDTHS[index] }} />

    <div className={eventRowStyles.status}>
      <Skeleton className={styles.statusTitle} />

      <Skeleton className={styles.statusDate} />
    </div>

    <div className={eventRowStyles.actions}>
      <div className={actionsStyles.desktopActions}>
        <Skeleton shape="chip" />
      </div>

      <Skeleton shape="chip" />
    </div>
  </div>)}
</div>;

export default EventListSkeleton;
