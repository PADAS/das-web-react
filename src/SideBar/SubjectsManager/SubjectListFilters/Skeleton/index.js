import Skeleton from '../../../../Skeleton';

import * as sortingControlsStyles from '../../../SidebarListSortingControls/styles.module.scss';
import * as subjectListFiltersStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const SubjectListFiltersSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${subjectListFiltersStyles.subjectListFilters} ${className}`}
  {...otherProps}
>
  <Skeleton className={subjectListFiltersStyles.searchBar} shape="block" />

  <div className={`${sortingControlsStyles.sortingButtons} ${subjectListFiltersStyles.sortingControls}`}>
    <Skeleton className={styles.sortingButton} shape="block" />

    <Skeleton className={styles.sortingButton} shape="block" />

    <Skeleton shape="chip" />
  </div>
</div>;

export default SubjectListFiltersSkeleton;
