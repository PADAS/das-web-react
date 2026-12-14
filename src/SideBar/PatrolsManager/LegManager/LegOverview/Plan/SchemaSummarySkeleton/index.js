import Skeleton from '../../../../../../Skeleton';

import * as planStyles from '../styles.module.scss';
import * as sectionStyles from '../../../../../../SchemaFormSummary/Section/styles.module.scss';
import * as styles from './styles.module.scss';
import * as summaryStyles from '../../../../../../SchemaFormSummary/styles.module.scss';

const COLUMNS = [
  {
    className: sectionStyles.halfWidthLeft,
    fields: [{ labelWidth: '2.875rem', valueWidth: '7.25rem' }, { labelWidth: '5.875rem', valueWidth: '2.5rem' }],
  },
  {
    className: sectionStyles.halfWidthRight,
    fields: [{ labelWidth: '8.875rem', valueWidth: '3rem' }, { labelWidth: '6.5rem', valueWidth: '4.5rem' }],
  },
];

const SchemaSummarySkeleton = ({ className = '', ...otherProps }) => <div
  className={`${summaryStyles.schemaFormSummary} ${planStyles.schemaFormSummary} ${className}`}
  data-testid="schemaSummarySkeleton"
  {...otherProps}
>
  <div className={`${sectionStyles.section} ${planStyles.section}`}>
    <div className={`${sectionStyles.sectionLabel} ${planStyles.sectionLabel} ${styles.stack}`}>
      <Skeleton className={styles.sectionLabel} />
    </div>

    <div className={sectionStyles.columns}>
      {COLUMNS.map((column, columnIndex) => <div
        className={`${sectionStyles.column} ${column.className}`}
        key={columnIndex}
      >
        <div className={sectionStyles.fields}>
          {column.fields.map((field, fieldIndex) => <div
            className={`${sectionStyles.field} ${styles.stack}`}
            key={fieldIndex}
          >
            <Skeleton className={styles.fieldLabel} style={{ width: field.labelWidth }} />

            <Skeleton className={styles.fieldValue} style={{ width: field.valueWidth }} />
          </div>)}
        </div>
      </div>)}
    </div>
  </div>
</div>;

export default SchemaSummarySkeleton;
