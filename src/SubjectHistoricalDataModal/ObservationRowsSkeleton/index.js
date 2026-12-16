import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const PROPERTY_VALUE_WIDTHS = ['4.25rem', '2.75rem', '3.5rem', '4.75rem', '3rem'];
const TIME_AGO_WIDTHS = ['2.75rem', '2.25rem', '3rem', '2.5rem'];

// The modal's table owns its header, so only its body rows stand in.
const ObservationRowsSkeleton = ({ observationProperties, rowCount, subjectIsStatic }) => <tbody
  aria-hidden="true"
  className={styles.observationRowsSkeleton}
  data-testid="observationRowsSkeleton"
>
  {Array.from({ length: rowCount }, (_, index) => <tr data-testid="observationRowsSkeleton-row" key={index}>
    <td>
      <div className={styles.dateTime}>
        <Skeleton className={styles.date} />

        <Skeleton className={styles.timeAgo} style={{ width: TIME_AGO_WIDTHS[index % TIME_AGO_WIDTHS.length] }} />
      </div>
    </td>

    {observationProperties.map((property, propertyIndex) => <td key={property}>
      <Skeleton
        className={styles.text}
        style={{ width: PROPERTY_VALUE_WIDTHS[(index + propertyIndex) % PROPERTY_VALUE_WIDTHS.length] }}
      />
    </td>)}

    {!subjectIsStatic && <td>
      <Skeleton className={`${styles.text} ${styles.location}`} />
    </td>}
  </tr>)}
</tbody>;

export default ObservationRowsSkeleton;
