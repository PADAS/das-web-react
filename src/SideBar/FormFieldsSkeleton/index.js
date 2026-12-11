import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const FIELD_LABEL_WIDTHS = ['6.5rem', '5rem', '7.5rem', '4.5rem', '6rem', '8rem'];

const FormFieldsSkeleton = ({ className = '', fieldCount = 4, ...otherProps }) => <div
  className={`${styles.formFieldsSkeleton} ${className}`}
  data-testid="formFieldsSkeleton"
  {...otherProps}
>
  {Array.from({ length: fieldCount }, (_, index) => <div
    className={styles.field}
    data-testid="formFieldsSkeleton-field"
    key={index}
  >
    <Skeleton className={styles.fieldLabel} style={{ width: FIELD_LABEL_WIDTHS[index % FIELD_LABEL_WIDTHS.length] }} />

    <Skeleton className={styles.fieldInput} data-testid="formFieldsSkeleton-input" shape="block" />
  </div>)}
</div>;

export default FormFieldsSkeleton;
