import { DEFAULT_COLUMN_WIDTH, EVENT_TYPE_COLUMN_WIDTH, SERIAL_COLUMN_WIDTH } from '../utils/constants';

import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

export const COLUMN_KINDS = { DATE: 'date', SERIAL: 'serial', TEXT: 'text', TITLE: 'title' };
const { DATE, SERIAL, TEXT, TITLE } = COLUMN_KINDS;

// The events table's columns before the user resizes, hides or moves any.
export const EVENTS_TABLE_COLUMNS = [
  { isSelectable: true, kind: TITLE },
  { kind: SERIAL, width: SERIAL_COLUMN_WIDTH },
  { kind: TEXT, width: EVENT_TYPE_COLUMN_WIDTH },
  { kind: TEXT, width: DEFAULT_COLUMN_WIDTH },
  { kind: DATE, width: DEFAULT_COLUMN_WIDTH },
  { kind: DATE, width: DEFAULT_COLUMN_WIDTH },
];

// The patrols table's columns before the user resizes, hides or moves any.
export const PATROLS_TABLE_COLUMNS = [
  { isSelectable: false, kind: TITLE },
  { kind: SERIAL, width: SERIAL_COLUMN_WIDTH },
  { kind: TEXT, width: DEFAULT_COLUMN_WIDTH },
  { kind: TEXT, width: DEFAULT_COLUMN_WIDTH },
  { kind: TEXT, width: DEFAULT_COLUMN_WIDTH },
  { kind: DATE, width: DEFAULT_COLUMN_WIDTH },
  { kind: DATE, width: DEFAULT_COLUMN_WIDTH },
];

// Enough rows to fill the tallest screens; the table clips the rest.
export const ROW_COUNT = 50;

const HEADER_LABEL_WIDTHS = ['1.875rem', '4.6875rem', '2.25rem', '3.25rem', '4.0625rem', '2.75rem'];
const TEXT_WIDTHS = ['3.75rem', '7rem', '5.25rem', '8.75rem', '3rem', '6rem'];
const TITLE_HEADER_LABEL_WIDTH = '1.6875rem';
const TITLE_WIDTHS = ['21rem', '7.5rem', '13rem', '4.75rem', '17.5rem', '9.5rem', '12rem', '6.25rem'];
const WIDTH_BY_COLUMN_KIND = { [DATE]: '6.3125rem', [SERIAL]: '2.4375rem' };

const calcTextWidth = (kind, index) => WIDTH_BY_COLUMN_KIND[kind] ?? TEXT_WIDTHS[index % TEXT_WIDTHS.length];

// A column without a width, the title by default, takes the width left over.
const FeedTableSkeleton = ({ className = '', columns = EVENTS_TABLE_COLUMNS, hasHeader = true, ...otherProps }) => {
  const renderCell = (column, columnIndex, children) => <div
    className={`${styles.cell} ${!column.width ? styles.fillingCell : ''}`}
    key={columnIndex}
    style={column.width ? { width: column.width } : undefined}
  >
    {children}
  </div>;

  return <div className={`${styles.feedTableSkeleton} ${className}`} data-testid="feedTableSkeleton" {...otherProps}>
    {hasHeader && <div className={`${styles.row} ${styles.header}`} data-testid="feedTableSkeleton-header">
      {columns.map((column, columnIndex) => renderCell(column, columnIndex, column.kind === TITLE
        ? <>
          {column.isSelectable && <Skeleton className={styles.checkbox} shape="block" />}

          <Skeleton className={styles.headerLabel} style={{ width: TITLE_HEADER_LABEL_WIDTH }} />
        </>
        : <>
          <Skeleton className={styles.dragHandle} shape="block" />

          <Skeleton
            className={styles.headerLabel}
            style={{ width: HEADER_LABEL_WIDTHS[columnIndex % HEADER_LABEL_WIDTHS.length] }}
          />
        </>))}
    </div>}

    {Array.from({ length: ROW_COUNT }, (_, rowIndex) => <div
      className={styles.row}
      data-testid="feedTableSkeleton-row"
      key={rowIndex}
    >
      {columns.map((column, columnIndex) => renderCell(column, columnIndex, column.kind === TITLE
        ? <>
          {column.isSelectable && <Skeleton className={styles.checkbox} shape="block" />}

          <Skeleton className={styles.icon} shape="block" />

          <Skeleton className={styles.title} style={{ width: TITLE_WIDTHS[rowIndex % TITLE_WIDTHS.length] }} />
        </>
        : <Skeleton className={styles.text} style={{ width: calcTextWidth(column.kind, rowIndex + columnIndex) }} />))}
    </div>)}
  </div>;
};

export default FeedTableSkeleton;
