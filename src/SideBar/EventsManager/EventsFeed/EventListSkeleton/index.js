import Skeleton from '../../../../Skeleton';

import * as actionsStyles from '../EventRow/Actions/styles.module.scss';
import * as eventRowStyles from '../EventRow/styles.module.scss';
import * as styles from './styles.module.scss';

const DETAILS_WIDTHS = ['5.25rem', '3.25rem', '4.5rem', '3.75rem', '4.25rem', '3.25rem', '4rem', '3.75rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;
const TITLE_WIDTHS = ['100%', '30%', '55%', '85%', '35%', '50%', '70%', '30%'];

// Rows borrow the event row's grid, so they keep its layout at every width.
const EventListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.eventListSkeleton} ${className}`}
  data-testid="eventListSkeleton"
  {...otherProps}
>
  {Array.from({ length: ROW_COUNT }, (_, index) => <div
    className={`${eventRowStyles.eventRow} ${styles.row}`}
    data-testid="eventListSkeleton-row"
    key={index}
  >
    <Skeleton className={eventRowStyles.icon} shape="block" />

    <Skeleton className={`${eventRowStyles.serialNumber} ${styles.serialNumber}`} />

    <div className={eventRowStyles.titleRow}>
      <Skeleton className={styles.title} style={{ width: TITLE_WIDTHS[index % TITLE_WIDTHS.length] }} />
    </div>

    <Skeleton className={`${eventRowStyles.details} ${styles.details}`} style={{
      width: DETAILS_WIDTHS[index % DETAILS_WIDTHS.length],
    }} />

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
