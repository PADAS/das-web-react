import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const FIELD_LABEL_WIDTHS = ['35%', '45%', '40%', '30%', '50%', '25%'];
const FIELD_VALUE_WIDTHS = ['60%', '40%', '70%', '50%', '45%', '65%'];

const FormFieldsSkeleton = ({ className = '', fieldCount = 4, isReadOnly = false }) => <div
  className={`${styles.formFieldsSkeleton} ${isReadOnly ? styles.readOnly : ''} ${className}`}
>
  {Array.from({ length: fieldCount }, (_, index) => <div className={styles.field} key={index}>
    <Skeleton
      className={styles.fieldLabel}
      style={{ width: FIELD_LABEL_WIDTHS[index % FIELD_LABEL_WIDTHS.length] }}
    />

    {isReadOnly
      ? <Skeleton
        className={styles.fieldValue}
        style={{ width: FIELD_VALUE_WIDTHS[index % FIELD_VALUE_WIDTHS.length] }}
      />
      : <Skeleton className={styles.fieldInput} shape="block" />}
  </div>)}
</div>;

export default FormFieldsSkeleton;
