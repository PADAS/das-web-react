import Skeleton from '../../../../Skeleton';
import SubjectListFiltersSkeleton from '../../SubjectListFilters/Skeleton';
import SubjectsMapActionsSkeleton from '../../SubjectsMapActions/Skeleton';

import * as styles from './styles.module.scss';
import * as subjectsTabStyles from '../styles.module.scss';
import * as subjectTreeBranchStyles from '../SubjectTree/SubjectTreeBranch/styles.module.scss';
import * as subjectTreeLeafStyles from '../SubjectTree/SubjectTreeLeaf/styles.module.scss';
import * as subjectTreeStyles from '../SubjectTree/styles.module.scss';

// Enough rows to fill the tallest screens; the loader clips the rest.
export const ROW_COUNT = 40;
const SUBJECT_GROUP_NAME_WIDTHS = ['4.75rem', '8.75rem', '3.75rem', '6rem', '8.25rem', '4.25rem', '8.25rem', '2rem'];
const SUBJECT_NAME_WIDTHS = ['9.5rem', '6.5rem', '2.75rem', '7.5rem', '4rem', '10.5rem', '6.25rem', '2.75rem'];
// Until the types load, the default subject types and the Other tab.
const SUBJECT_TYPE_TAB_TITLE_WIDTHS = ['3.75rem', '3.6875rem', '3.75rem', '3.5625rem', '2.75rem'];

const renderSubjectTypeTab = (index, tabContent) => <span
  className={styles.tab}
  data-testid="subjectsTabSkeleton-tab"
  key={index}
>
  {tabContent}
</span>;

const SubjectsTabSkeleton = ({ isGrouped = true, subjectTypeTabTitles = null, ...otherProps }) => <div
  aria-hidden="true"
  className={styles.subjectsTabSkeleton}
  data-testid="subjectsTabSkeleton"
  {...otherProps}
>
  <div className={`${subjectsTabStyles.tabs} ${styles.tabs}`}>
    {/* Each known title, hidden in its bar, gives the bar its tab's width. */}
    {subjectTypeTabTitles
      ? subjectTypeTabTitles.map((subjectTypeTabTitle, index) => renderSubjectTypeTab(
        index,
        <Skeleton className={styles.tabTitle}>
          <span className={styles.hiddenTabTitle}>{subjectTypeTabTitle}</span>
        </Skeleton>
      ))
      : SUBJECT_TYPE_TAB_TITLE_WIDTHS.map((tabTitleWidth, index) => renderSubjectTypeTab(
        index,
        <Skeleton className={styles.tabTitle} style={{ width: tabTitleWidth }} />
      ))}
  </div>

  <SubjectListFiltersSkeleton className={subjectsTabStyles.filters} />

  <ul className={subjectTreeStyles.subjectTree}>
    <li className={`${subjectTreeStyles.allSubjectsRow} ${!isGrouped ? subjectTreeStyles.ungrouped : ''}`}>
      <Skeleton className={styles.checkbox} />

      <span className={subjectTreeStyles.name}>
        <Skeleton className={`${styles.name} ${styles.allSubjectsName}`} />
      </span>

      <SubjectsMapActionsSkeleton buttonCount={2} />
    </li>

    {Array.from({ length: ROW_COUNT }, (_, index) => isGrouped
      ? <li
        className={subjectTreeBranchStyles.subjectTreeBranch}
        data-testid="subjectsTabSkeleton-groupRow"
        key={index}
      >
        <Skeleton className={styles.checkbox} />

        <span className={subjectTreeBranchStyles.name}>
          <Skeleton
            className={styles.name}
            style={{ width: SUBJECT_GROUP_NAME_WIDTHS[index % SUBJECT_GROUP_NAME_WIDTHS.length] }}
          />
        </span>

        <SubjectsMapActionsSkeleton buttonCount={2} />

        <span className={styles.expandButton}>
          <Skeleton className={styles.expandIcon} />
        </span>
      </li>
      : <li
        className={subjectTreeLeafStyles.subjectTreeLeaf}
        data-testid="subjectsTabSkeleton-subjectRow"
        key={index}
      >
        <Skeleton className={styles.checkbox} />

        <Skeleton className={styles.icon} />

        <span className={subjectTreeLeafStyles.nameStack}>
          <Skeleton
            className={styles.name}
            style={{ width: SUBJECT_NAME_WIDTHS[index % SUBJECT_NAME_WIDTHS.length] }}
          />
        </span>

        <span className={styles.lastUpdate}>
          <Skeleton className={styles.lastUpdateElapsed} />

          <Skeleton className={styles.lastUpdateDate} />
        </span>

        <SubjectsMapActionsSkeleton />
      </li>)}
  </ul>
</div>;

export default SubjectsTabSkeleton;
