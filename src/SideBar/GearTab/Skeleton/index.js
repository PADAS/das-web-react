import Skeleton from '../../../Skeleton';

import * as gearTabStyles from '../styles.module.scss';
import * as mapLayersStyles from '../../MapLayersTab/styles.module.scss';

const GEAR_NAME_WIDTHS = ['35%', '50%', '28%', '45%', '32%', '55%', '40%', '25%'];

// The real rows' Collapsible classes give each placeholder group their size.
const GearTabSkeleton = ({ isGrouped = true, ...otherProps }) => <div
  aria-hidden="true"
  data-testid="gearTabSkeleton"
  {...otherProps}
>
  {isGrouped
    ? <ul className={mapLayersStyles.list}>
      {GEAR_NAME_WIDTHS.map((nameWidth) => <li key={nameWidth}>
        <div className="Collapsible">
          <span className="Collapsible__trigger is-closed">
            <span className={mapLayersStyles.trigger}>
              <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

              <Skeleton style={{ width: nameWidth }} />
            </span>
          </span>
        </div>
      </li>)}
    </ul>
    : <ul className={`${mapLayersStyles.flatCheckableList} ${gearTabStyles.gearFlatList}`}>
      {GEAR_NAME_WIDTHS.map((nameWidth) => <li key={nameWidth}>
        <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

        <span className={mapLayersStyles.itemTitle}>
          <Skeleton style={{ width: nameWidth }} />
        </span>

        <Skeleton shape="chip" />
      </li>)}
    </ul>}
</div>;

export default GearTabSkeleton;
