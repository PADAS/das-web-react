import * as styles from './styles.module.scss';

// Its container announces what is loading, so the shape itself stays silent.
const Skeleton = ({ className = '', shape = 'bar', ...otherProps }) => <span
  aria-hidden="true"
  className={`${styles.skeleton} ${styles[shape] ?? ''} ${className}`}
  {...otherProps}
/>;

export default Skeleton;
