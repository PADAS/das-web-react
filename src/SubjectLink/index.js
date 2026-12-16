import { TAB_KEYS } from '../constants';
import useHasSubjectPage from '../hooks/useHasSubjectPage';

import Link from '../Link';

import * as styles from './styles.module.scss';

const SubjectLink = ({ children, className = '', fallback = children, subject, ...otherProps }) => {
  const hasSubjectPage = useHasSubjectPage(subject);

  return hasSubjectPage
    ? <Link className={`${styles.subjectLink} ${className}`} to={`/${TAB_KEYS.SUBJECTS}/${subject.id}`} {...otherProps}>
      {children}
    </Link>
    : fallback;
};

export default SubjectLink;
