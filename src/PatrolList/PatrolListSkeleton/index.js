import FeedListItem from '../../FeedListItem';
import Skeleton from '../../Skeleton';

import * as patrolListItemStyles from '../../PatrolListItem/styles.module.scss';
import * as styles from './styles.module.scss';

const TITLE_WIDTHS = ['50%', '35%', '60%', '45%', '55%', '40%', '65%', '45%'];

// Rows are real feed list items, so they keep their height at every width.
const PatrolListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.patrolListSkeleton} ${className}`}
  data-testid="patrolListSkeleton"
  {...otherProps}
>
  {TITLE_WIDTHS.map((titleWidth, index) => <FeedListItem
    aria-hidden="true"
    Component="div"
    ControlsComponent={<div className={patrolListItemStyles.controls}>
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

      <Skeleton style={{ width: titleWidth }} />
    </>}
  />)}
</div>;

export default PatrolListSkeleton;
