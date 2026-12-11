import Skeleton from '../../../../Skeleton';

import * as mapLayersStyles from '../../styles.module.scss';
import * as subjectsTabStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const GROUP_NAME_WIDTHS = ['4.5rem', '15rem', '10rem', '14rem', '7rem', '16.5rem', '9.5rem', '5.5rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;
const SUBJECT_CONTROL_COUNT = 3;
const SUBJECT_NAME_WIDTHS = ['9.5rem', '6.5rem', '10.5rem', '4.75rem', '7rem', '5.25rem', '8.5rem', '4rem'];

const renderDateTime = (className = '') => <span className={`${mapLayersStyles.dateTimeSkeleton} ${className}`}>
  <Skeleton className={mapLayersStyles.dateSkeleton} />

  <Skeleton className={mapLayersStyles.timeAgoSkeleton} />
</span>;

// The real rows' Collapsible classes give each placeholder group their size.
const SubjectsTabSkeleton = ({ isGrouped = true, ...otherProps }) => <div
  aria-hidden="true"
  data-testid="subjectsTabSkeleton"
  {...otherProps}
>
  {isGrouped
    ? <ul className={mapLayersStyles.list}>
      {Array.from({ length: ROW_COUNT }, (_, index) => <li key={index}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <div className="Collapsible">
          <span className="Collapsible__trigger is-closed">
            <span className={mapLayersStyles.trigger}>
              <span className={styles.groupName}>
                <Skeleton
                  className={styles.groupNameBar}
                  style={{ width: GROUP_NAME_WIDTHS[index % GROUP_NAME_WIDTHS.length] }}
                />
              </span>

              {renderDateTime()}

              <Skeleton shape="chip" />

              <Skeleton shape="chip" />
            </span>
          </span>
        </div>
      </li>)}
    </ul>
    : <ul className={mapLayersStyles.flatCheckableList}>
      {Array.from({ length: ROW_COUNT }, (_, index) => <li key={index}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <span className={mapLayersStyles.itemTitle}>
          <Skeleton
            className={styles.subjectNameBar}
            style={{ width: SUBJECT_NAME_WIDTHS[index % SUBJECT_NAME_WIDTHS.length] }}
          />
        </span>

        {renderDateTime(subjectsTabStyles.subjectDateTime)}

        <span className={styles.subjectControls}>
          {Array.from({ length: SUBJECT_CONTROL_COUNT }, (_, controlIndex) => <Skeleton
            key={controlIndex}
            shape="chip"
          />)}
        </span>
      </li>)}
    </ul>}
</div>;

export default SubjectsTabSkeleton;
