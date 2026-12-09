import { ReactComponent as ChevronRightIcon } from '../../../common/images/icons/chevron-right.svg';

import Link from '../../../Link';

import * as styles from './styles.module.scss';

const Breadcrumb = ({ 'aria-label': ariaLabel, className = '', crumbs, ...otherProps }) => <nav
    aria-label={ariaLabel}
    className={`${styles.breadcrumb} ${className}`}
    {...otherProps}
  >
  <ol>
    {crumbs.map((crumb, index) => {
      const isCurrentCrumb = index === crumbs.length - 1;

      // A crumb still loading has a placeholder for a label, and no text to show.
      const crumbTitle = typeof crumb.label === 'string' ? crumb.label : undefined;

      return <li key={crumb.to ?? crumbTitle ?? index}>
        {isCurrentCrumb && <span aria-current="page" className={styles.currentCrumb} title={crumbTitle}>
          {crumb.label}
        </span>}

        {!isCurrentCrumb && !!crumb.to && <Link replace={crumb.replace} state={crumb.state} to={crumb.to}>
          {crumb.label}
        </Link>}

        {!isCurrentCrumb && !crumb.to && crumb.label}

        {!isCurrentCrumb && <ChevronRightIcon aria-hidden="true" />}
      </li>;
    })}
  </ol>
</nav>;

export default Breadcrumb;
