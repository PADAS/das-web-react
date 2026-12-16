import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../../Skeleton';
import SubjectsMapActionsSkeleton from '../../../SubjectsMapActions/Skeleton';

import * as subjectGroupTableStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

// Enough rows to fill the tallest screens; the page clips the rest.
export const ROW_COUNT = 30;
const SUBJECT_NAME_WIDTHS = ['8.25rem', '6rem', '9.25rem', '5.5rem', '4.25rem', '7.75rem', '8.5rem', '5.5rem'];

// DAS does not serve who updated a subject yet, so that column stays empty.
const SubjectGroupTableSkeleton = ({ className = '', ...otherProps }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectGroup.subjectGroupTable' });

  return <div className={`${subjectGroupTableStyles.subjectGroupTable} ${className}`} {...otherProps}>
    <div className={subjectGroupTableStyles.tableWrapper}>
      <table className={`${subjectGroupTableStyles.table} ${styles.table}`}>
        <thead>
          <tr>
            <th className={subjectGroupTableStyles.visibilityColumn} />

            <th>{t('nameColumnTitle')}</th>

            <th className={subjectGroupTableStyles.lastUpdateColumn}>{t('lastUpdateColumnTitle')}</th>

            <th className={subjectGroupTableStyles.updatedByColumn}>{t('updatedByColumnTitle')}</th>

            <th className={subjectGroupTableStyles.actionsColumn} />
          </tr>
        </thead>

        <tbody>
          {Array.from({ length: ROW_COUNT }, (_, index) => <tr className={subjectGroupTableStyles.row} key={index}>
            <td className={subjectGroupTableStyles.visibilityColumn}>
              <Skeleton className={styles.checkbox} />
            </td>

            <td className={subjectGroupTableStyles.nameColumn}>
              <div className={subjectGroupTableStyles.subjectName}>
                <Skeleton className={styles.icon} />

                <Skeleton
                  className={styles.text}
                  style={{ width: SUBJECT_NAME_WIDTHS[index % SUBJECT_NAME_WIDTHS.length] }}
                />
              </div>
            </td>

            <td className={subjectGroupTableStyles.lastUpdateColumn}>
              <Skeleton className={`${styles.text} ${styles.lastUpdate}`} />
            </td>

            <td />

            <td className={subjectGroupTableStyles.actionsColumn}>
              <div className={subjectGroupTableStyles.actions}>
                <SubjectsMapActionsSkeleton />

                <span className={styles.viewButton}>
                  <Skeleton className={styles.viewIcon} />
                </span>
              </div>
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
};

export default SubjectGroupTableSkeleton;
