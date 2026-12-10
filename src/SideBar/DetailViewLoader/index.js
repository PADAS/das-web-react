import FormFieldsSkeleton from '../FormFieldsSkeleton';

import * as styles from './styles.module.scss';

// Each screen passes a skeleton of its own layout, so the swap to the loaded
// screen does not move anything; form fields stand in for any other screen.
const DetailViewLoader = ({ children, className = '', label, ...otherProps }) => <div
    className={`${styles.detailViewLoader} ${className}`}
    role="status"
    {...otherProps}
  >
  {children ?? <FormFieldsSkeleton className={styles.defaultSkeleton} />}

  <span className="sr-only">{label}</span>
</div>;

export default DetailViewLoader;
