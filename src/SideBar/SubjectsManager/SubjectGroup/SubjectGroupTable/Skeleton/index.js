import { useTranslation } from 'react-i18next';

import Skeleton from '../../../../../Skeleton';
import SubjectsMapActionsSkeleton from '../../../SubjectsMapActions/Skeleton';

import * as subjectGroupTableStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const SUBJECT_NAME_WIDTHS = ['60%', '45%', '70%', '50%', '65%', '40%'];

const SubjectGroupTableSkeleton = ({ className = '', ...otherProps }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectGroup.subjectGroupTable' });

  return <div className={`${subjectGroupTableStyles.subjectGroupTable} ${className}`} {...otherProps}>
    <div className={subjectGroupTableStyles.tableWrapper}>
      <table className={subjectGroupTableStyles.table}>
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
          {SUBJECT_NAME_WIDTHS.map((nameWidth, index) => <tr className={subjectGroupTableStyles.row} key={index}>
            <td className={subjectGroupTableStyles.visibilityColumn}>
              <Skeleton className={styles.checkbox} />
            </td>

            <td className={subjectGroupTableStyles.nameColumn}>
              <div className={subjectGroupTableStyles.subjectName}>
                <Skeleton className={subjectGroupTableStyles.icon} />

                <Skeleton style={{ width: nameWidth }} />
              </div>
            </td>

            <td className={subjectGroupTableStyles.lastUpdateColumn}>
              <Skeleton />
            </td>

            <td>
              <Skeleton />
            </td>

            <td className={subjectGroupTableStyles.actionsColumn}>
              <div className={subjectGroupTableStyles.actions}>
                <SubjectsMapActionsSkeleton />
              </div>
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
};

export default SubjectGroupTableSkeleton;
