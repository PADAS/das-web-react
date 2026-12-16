import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const FooterActionButtonSkeleton = ({
  className = '',
  hasIcon = true,
  hasMenuToggle = false,
  label,
  ...otherProps
}) => <Skeleton
  className={`${styles.footerActionButtonSkeleton} ${hasIcon ? styles.iconButton : styles.textButton} ${className}`}
  data-testid="footerActionButtonSkeleton"
  shape="chip"
  {...otherProps}
>
  {/* Hidden, the label gives the bar its button's width in any language. */}
  <span className={styles.label}>{label}</span>

  {hasMenuToggle && <span className={styles.menuToggle} data-testid="footerActionButtonSkeleton-menuToggle">
    <span className={styles.caret} />
  </span>}
</Skeleton>;

export default FooterActionButtonSkeleton;
