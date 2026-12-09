import FormFieldsSkeleton from '../FormFieldsSkeleton';

import * as styles from './styles.module.scss';

// A screen passes its own layout's skeleton, so nothing moves once it loads.
const DetailViewLoader = ({ children, className = '', label, ...otherProps }) => <div
    className={`${styles.detailViewLoader} ${className}`}
    role="status"
    {...otherProps}
  >
  {children ?? <FormFieldsSkeleton className={styles.defaultSkeleton} />}

  <span className="sr-only">{label}</span>
</div>;

export default DetailViewLoader;
