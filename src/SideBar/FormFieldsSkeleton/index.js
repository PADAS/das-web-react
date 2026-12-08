import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const FIELD_LABEL_WIDTHS = ['35%', '45%', '40%', '30%', '50%', '25%'];
const FIELD_VALUE_WIDTHS = ['60%', '40%', '70%', '50%', '45%', '65%'];

const FormFieldsSkeleton = ({ className = '', fieldCount = 4, isReadOnly = false, ...otherProps }) => <div
  className={`${styles.formFieldsSkeleton} ${isReadOnly ? styles.readOnly : ''} ${className}`}
  data-testid="formFieldsSkeleton"
  {...otherProps}
>
  {Array.from({ length: fieldCount }, (_, index) => <div
    className={styles.field}
    data-testid="formFieldsSkeleton-field"
    key={index}
  >
    <Skeleton style={{ width: FIELD_LABEL_WIDTHS[index % FIELD_LABEL_WIDTHS.length] }} />

    {isReadOnly
      ? <Skeleton
        data-testid="formFieldsSkeleton-value"
        style={{ width: FIELD_VALUE_WIDTHS[index % FIELD_VALUE_WIDTHS.length] }}
      />
      : <Skeleton className={styles.fieldInput} data-testid="formFieldsSkeleton-input" shape="block" />}
  </div>)}
</div>;

export default FormFieldsSkeleton;
