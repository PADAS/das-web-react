import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowUpRightIcon } from '../common/images/icons/arrow-up-right.svg';

import { TAB_KEYS } from '../constants';
import useHasSubjectPage from '../hooks/useHasSubjectPage';

import Link from '../Link';

import * as styles from './styles.module.scss';

const ViewSubjectLink = ({ className = '', subject, subjectName, ...otherProps }) => {
  const { t } = useTranslation('components', { keyPrefix: 'viewSubjectLink' });

  const hasSubjectPage = useHasSubjectPage(subject);

  if (!hasSubjectPage) {
    return null;
  }

  return <Link
    aria-label={t('linkLabel', { name: subjectName })}
    className={`${styles.viewSubjectLink} ${className}`}
    title={t('linkTooltip')}
    to={`/${TAB_KEYS.SUBJECTS}/${subject.id}`}
    {...otherProps}
  >
    <ArrowUpRightIcon aria-hidden="true" />
  </Link>;
};

export default ViewSubjectLink;
