import Skeleton from '../../../../../Skeleton';

import * as activitySectionStyles from '../../../../../DetailViewComponents/ActivitySection/styles.module.scss';
import * as linkRowStyles from '../LinkRow/styles.module.scss';
import * as linksStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

// Subjects report more events than they lead patrols; only event rows expand.
const IS_EVENT_ROW_PATTERN = [true, true, false, true, false, true, true, false];
// Enough rows to fill the tallest screens; the tab clips the rest.
export const ROW_COUNT = 30;
const TITLE_WIDTHS = ['8.75rem', '6.25rem', '7.5rem', '5.25rem', '10.5rem', '4.25rem', '8rem', '5.75rem'];

const LinksSkeleton = ({ className = '', ...otherProps }) => <ul
  className={`${linksStyles.list} ${styles.linksSkeleton} ${className}`}
  data-testid="linksSkeleton"
  {...otherProps}
>
  {Array.from({ length: ROW_COUNT }, (_, index) => {
    const isEventRow = IS_EVENT_ROW_PATTERN[index % IS_EVENT_ROW_PATTERN.length];

    return <li className={activitySectionStyles.listItem} data-testid="linksSkeleton-row" key={index}>
      <div className={activitySectionStyles.itemRow}>
        <Skeleton className={styles.icon} />

        <div className={activitySectionStyles.itemDetails}>
          <div className={linkRowStyles.titleGroup}>
            <Skeleton
              className={`${styles.text} ${isEventRow ? styles.eventSerialNumber : styles.patrolSerialNumber}`}
            />

            <span className={activitySectionStyles.itemTitle}>
              <Skeleton className={styles.text} style={{ width: TITLE_WIDTHS[index % TITLE_WIDTHS.length] }} />
            </span>
          </div>

          <div className={linkRowStyles.metaGroup}>
            <Skeleton className={`${linkRowStyles.label} ${styles.text} ${
              isEventRow ? styles.reportedByLabel : styles.teamLeadLabel
            }`} />

            <Skeleton className={`${styles.text} ${styles.date}`} />
          </div>
        </div>

        <div className={activitySectionStyles.itemActionButtonContainer}>
          <Skeleton className={styles.openIcon} />
        </div>

        <div className={activitySectionStyles.itemActionButtonContainer}>
          {isEventRow && <Skeleton className={styles.collapseIcon} />}
        </div>
      </div>
    </li>;
  })}
</ul>;

export default LinksSkeleton;
