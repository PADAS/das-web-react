import Skeleton from '../../Skeleton';

import * as reportFormSummaryStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const SCHEMA_FIELD_LABEL_WIDTHS = ['7rem', '5.5rem', '8.25rem', '6.25rem'];
const SCHEMA_FIELD_VALUE_WIDTHS = ['4.5rem', '6rem', '3rem', '5.25rem'];

const ReportFormSummarySkeleton = ({ className = '', ...otherProps }) => <div
  className={`${reportFormSummaryStyles.reportFormSummary} ${styles.reportFormSummarySkeleton} ${className}`}
  data-testid="reportFormSummarySkeleton"
  {...otherProps}
>
  <div className={reportFormSummaryStyles.nonSchemaFields}>
    <div className={reportFormSummaryStyles.nonSchemaField}>
      <Skeleton className={`${styles.label} ${styles.eventTypeLabel}`} />

      <Skeleton className={`${styles.value} ${styles.eventTypeValue}`} />
    </div>

    <div className={reportFormSummaryStyles.nonSchemaField}>
      <Skeleton className={`${styles.label} ${styles.reportedByLabel}`} />

      <Skeleton className={`${styles.value} ${styles.reportedByValue}`} />
    </div>
  </div>

  <div className={`${reportFormSummaryStyles.schemaSection} ${styles.schemaFields}`}>
    {SCHEMA_FIELD_LABEL_WIDTHS.map((labelWidth, index) => <div
      className={styles.schemaField}
      data-testid="reportFormSummarySkeleton-schemaField"
      key={labelWidth}
    >
      <Skeleton className={styles.label} style={{ width: labelWidth }} />

      <Skeleton className={styles.value} style={{ width: SCHEMA_FIELD_VALUE_WIDTHS[index] }} />
    </div>)}
  </div>
</div>;

export default ReportFormSummarySkeleton;
