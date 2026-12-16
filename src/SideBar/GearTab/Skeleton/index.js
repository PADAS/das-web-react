import Skeleton from '../../../Skeleton';

import * as gearTabStyles from '../styles.module.scss';
import * as mapLayersStyles from '../../MapLayersTab/styles.module.scss';
import * as styles from './styles.module.scss';

const GEAR_NAME_WIDTHS = ['5.75rem', '6.25rem', '5.25rem', '6rem', '5.5rem', '6.5rem', '5rem', '5.75rem'];
// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;

const renderGearRows = () => Array.from({ length: ROW_COUNT }, (_, index) => <li key={index}>
  <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

  <span className={mapLayersStyles.itemTitle}>
    <Skeleton className={styles.gearName} style={{ width: GEAR_NAME_WIDTHS[index % GEAR_NAME_WIDTHS.length] }} />
  </span>

  <span className={`${mapLayersStyles.dateTimeSkeleton} ${gearTabStyles.gearDateTime}`}>
    <Skeleton className={mapLayersStyles.dateSkeleton} />

    <Skeleton className={mapLayersStyles.timeAgoSkeleton} />
  </span>

  <span className={mapLayersStyles.controls}>
    <Skeleton shape="chip" />
  </span>
</li>);

// Manufacturers start open, so the grouped skeleton opens its first one too.
const GearTabSkeleton = ({ isGrouped = true, ...otherProps }) => <div
  aria-hidden="true"
  data-testid="gearTabSkeleton"
  {...otherProps}
>
  {isGrouped
    ? <ul className={mapLayersStyles.list}>
      <li>
        <div className="Collapsible">
          <span className="Collapsible__trigger is-open">
            <span className={mapLayersStyles.trigger}>
              <Skeleton className={mapLayersStyles.checkmarkSkeleton} />

              <Skeleton className={styles.manufacturerName} />
            </span>
          </span>

          <div className="Collapsible__contentOuter">
            <ul className={`${mapLayersStyles.list} ${mapLayersStyles.itemList} ${gearTabStyles.gearFlatList}`}>
              {renderGearRows()}
            </ul>
          </div>
        </div>
      </li>
    </ul>
    : <ul className={`${mapLayersStyles.flatCheckableList} ${gearTabStyles.gearFlatList}`}>
      {renderGearRows()}
    </ul>}
</div>;

export default GearTabSkeleton;
