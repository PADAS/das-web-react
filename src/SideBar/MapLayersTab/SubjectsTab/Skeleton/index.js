import Skeleton from '../../../../Skeleton';

import * as mapLayersStyles from '../../styles.module.scss';

const SUBJECT_NAME_WIDTHS = ['35%', '50%', '28%', '45%', '32%', '55%', '40%', '25%'];

// The real rows' Collapsible classes give each placeholder group their size.
const SubjectsTabSkeleton = ({ isGrouped = true, ...otherProps }) => <div
  aria-hidden="true"
  data-testid="subjectsTabSkeleton"
  {...otherProps}
>
  {isGrouped
    ? <ul className={mapLayersStyles.list}>
      {SUBJECT_NAME_WIDTHS.map((nameWidth) => <li key={nameWidth}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <div className="Collapsible">
          <span className="Collapsible__trigger is-closed">
            <span className={mapLayersStyles.trigger}>
              <Skeleton style={{ width: nameWidth }} />
            </span>
          </span>
        </div>
      </li>)}
    </ul>
    : <ul className={mapLayersStyles.flatCheckableList}>
      {SUBJECT_NAME_WIDTHS.map((nameWidth) => <li key={nameWidth}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <span className={mapLayersStyles.itemTitle}>
          <Skeleton style={{ width: nameWidth }} />
        </span>
      </li>)}
    </ul>}
</div>;

export default SubjectsTabSkeleton;
