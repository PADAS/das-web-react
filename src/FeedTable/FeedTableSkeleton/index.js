import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const CELL_WIDTHS_BY_ROW = [
  ['40%', '70%', '55%', '60%', '45%'],
  ['35%', '50%', '65%', '40%', '55%'],
  ['45%', '80%', '45%', '55%', '35%'],
  ['30%', '60%', '70%', '45%', '50%'],
  ['40%', '45%', '50%', '65%', '40%'],
  ['35%', '75%', '40%', '50%', '60%'],
  ['45%', '55%', '60%', '40%', '45%'],
  ['30%', '65%', '55%', '60%', '35%'],
];
const HEADER_CELL_WIDTHS = ['50%', '35%', '40%', '45%', '30%'];

// While the grid loads rows, its real header stays above the skeleton.
const FeedTableSkeleton = ({ className = '', hasHeader = true, ...otherProps }) => <div
  className={`${styles.feedTableSkeleton} ${className}`}
  data-testid="feedTableSkeleton"
  {...otherProps}
>
  {hasHeader && <div className={`${styles.row} ${styles.header}`} data-testid="feedTableSkeleton-header">
    {HEADER_CELL_WIDTHS.map((cellWidth, index) => <div className={styles.cell} key={index}>
      <Skeleton style={{ width: cellWidth }} />
    </div>)}
  </div>}

  {CELL_WIDTHS_BY_ROW.map((cellWidths, rowIndex) => <div
    className={styles.row}
    data-testid="feedTableSkeleton-row"
    key={rowIndex}
  >
    {cellWidths.map((cellWidth, cellIndex) => <div className={styles.cell} key={cellIndex}>
      <Skeleton style={{ width: cellWidth }} />
    </div>)}
  </div>)}
</div>;

export default FeedTableSkeleton;
