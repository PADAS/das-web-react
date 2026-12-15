import { EVENT_LINK_TARGET_TYPES } from '../../constants';

import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const { INCIDENT, PATROL } = EVENT_LINK_TARGET_TYPES;

const DETAILS_WIDTHS_BY_TYPE = {
  [INCIDENT]: ['2.8125rem', '2.4375rem'],
  [PATROL]: ['4.75rem', '2.5rem', '5rem', '2.75rem', '6rem', '2.625rem'],
};
export const ROW_COUNT = 20;
const TITLE_WIDTHS = ['11rem', '8.5rem', '15rem', '10rem', '13.5rem', '9rem', '12rem'];

const LinkTargetListSkeleton = ({ className = '', type = INCIDENT, ...otherProps }) => {
  const detailsWidths = DETAILS_WIDTHS_BY_TYPE[type];

  return <div
    className={`${styles.linkTargetListSkeleton} ${styles[type]} ${className}`}
    data-testid="linkTargetListSkeleton"
    {...otherProps}
  >
    {Array.from({ length: ROW_COUNT }, (_, index) => <div
      className={styles.linkTargetOption}
      data-testid="linkTargetListSkeleton-row"
      key={index}
    >
      <Skeleton className={styles.icon} shape="block" />

      <Skeleton className={styles.serialNumber} />

      <Skeleton className={styles.title} style={{ width: TITLE_WIDTHS[index % TITLE_WIDTHS.length] }} />

      <Skeleton className={styles.details} style={{ width: detailsWidths[index % detailsWidths.length] }} />

      <div className={styles.status}>
        <Skeleton className={styles.statusTitle} />

        <Skeleton className={styles.statusDate} />
      </div>

      <Skeleton className={styles.addButtonPlaceholder} data-testid="linkTargetListSkeleton-addButton" shape="block" />
    </div>)}
  </div>;
};

export default LinkTargetListSkeleton;
