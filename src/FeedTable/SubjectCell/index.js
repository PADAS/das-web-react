import SubjectLink from '../../SubjectLink';

import * as styles from './styles.module.scss';

const SubjectCell = ({ data, getSubject, value }) => <span className={styles.subjectCell}>
  <SubjectLink
    className={styles.subjectName}
    fallback={<span className={styles.subjectName}>{value}</span>}
    subject={getSubject(data)}
  >
    {value}
  </SubjectLink>
</span>;

export default SubjectCell;
