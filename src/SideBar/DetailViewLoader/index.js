import FormFieldsSkeleton from '../FormFieldsSkeleton';
import LoadingStatus from '../../LoadingStatus';

import * as styles from './styles.module.scss';

// A screen passes its own layout's skeleton, so nothing moves once it loads.
const DetailViewLoader = ({ children, className = '', label, ...otherProps }) => <LoadingStatus
  className={`${styles.detailViewLoader} ${className}`}
  label={label}
  {...otherProps}
>
  {children ?? <FormFieldsSkeleton className={styles.defaultSkeleton} />}
</LoadingStatus>;

export default DetailViewLoader;
