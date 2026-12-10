import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const DETAILS_WIDTHS = ['25%', '40%', '30%', '45%', '20%', '35%'];
const TITLE_WIDTHS = ['55%', '40%', '65%', '45%', '60%', '35%'];

const LinkTargetListSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${styles.linkTargetListSkeleton} ${className}`}
  data-testid="linkTargetListSkeleton"
  {...otherProps}
>
  {TITLE_WIDTHS.map((titleWidth, index) => <div
    className={styles.linkTargetOption}
    data-testid="linkTargetListSkeleton-row"
    key={index}
  >
    <Skeleton className={styles.icon} shape="block" />

    <Skeleton className={styles.serialNumber} />

    <Skeleton className={styles.title} style={{ width: titleWidth }} />

    <Skeleton className={styles.details} style={{ width: DETAILS_WIDTHS[index] }} />

    <div className={styles.status}>
      <Skeleton className={styles.statusTitle} />

      <Skeleton className={styles.statusDate} />
    </div>

    <Skeleton className={styles.addButtonPlaceholder} data-testid="linkTargetListSkeleton-addButton" shape="block" />
  </div>)}
</div>;

export default LinkTargetListSkeleton;
