import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const FooterActionButtonSkeleton = ({ className = '', label, ...otherProps }) => <Skeleton
  className={`${styles.footerActionButtonSkeleton} ${className}`}
  data-testid="footerActionButtonSkeleton"
  shape="chip"
  {...otherProps}
>
  {/* Hidden, the label gives the bar its button's width in any language. */}
  <span className={styles.label}>{label}</span>
</Skeleton>;

export default FooterActionButtonSkeleton;
