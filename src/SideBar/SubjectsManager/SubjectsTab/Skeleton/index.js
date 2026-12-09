import Skeleton from '../../../../Skeleton';
import SubjectListFiltersSkeleton from '../../SubjectListFilters/Skeleton';
import SubjectsMapActionsSkeleton from '../../SubjectsMapActions/Skeleton';

import * as subjectsTabStyles from '../styles.module.scss';
import * as subjectTreeStyles from '../SubjectTree/styles.module.scss';
import * as styles from './styles.module.scss';

const SUBJECT_TYPE_TAB_COUNT = 4;
const SUBJECT_TREE_ROW_NAME_WIDTHS = ['45%', '35%', '55%', '30%', '50%', '40%', '25%', '45%'];

const SubjectsTabSkeleton = (props) => <div
  aria-hidden="true"
  className={styles.subjectsTabSkeleton}
  data-testid="subjectsTabSkeleton"
  {...props}
>
  <div className={`${subjectsTabStyles.tabs} ${styles.tabs}`}>
    {Array.from({ length: SUBJECT_TYPE_TAB_COUNT }, (_, index) => <Skeleton
      className={styles.tabTitle}
      data-testid="subjectsTabSkeleton-tab"
      key={index}
    />)}
  </div>

  <SubjectListFiltersSkeleton className={subjectsTabStyles.filters} />

  <ul className={subjectTreeStyles.subjectTree}>
    {SUBJECT_TREE_ROW_NAME_WIDTHS.map((nameWidth, index) => <li
      className={subjectTreeStyles.allSubjectsRow}
      key={index}
    >
      <Skeleton className={styles.checkbox} />

      <span className={subjectTreeStyles.name}>
        <Skeleton style={{ width: nameWidth }} />
      </span>

      <SubjectsMapActionsSkeleton buttonCount={2} />
    </li>)}
  </ul>
</div>;

export default SubjectsTabSkeleton;
