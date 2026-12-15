import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../../../../constants';

import DetailViewHeader from '../../../DetailViewHeader';
import DetailViewLoader from '../../../DetailViewLoader';
import Skeleton from '../../../../Skeleton';
import SubjectGroupTableSkeleton from '../SubjectGroupTable/Skeleton';
import SubjectListFiltersSkeleton from '../../SubjectListFilters/Skeleton';
import SubjectsMapActionsSkeleton from '../../SubjectsMapActions/Skeleton';

import * as subjectGroupStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

// The header is the page's own, so only the group's name and data stand in.
const SubjectGroupSkeleton = () => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectGroup' });

  return <div className={subjectGroupStyles.subjectGroup}>
    <DetailViewHeader
      breadcrumbLabel={t('breadcrumbLabel')}
      crumbs={[
        { label: t('subjectsCrumbLabel'), to: `/${TAB_KEYS.SUBJECTS}` },
        { label: <Skeleton className={styles.crumb} /> },
      ]}
      renderActions={() => <SubjectsMapActionsSkeleton aria-hidden="true" />}
      renderTitleBar={() => <>
        <div aria-hidden="true" className={subjectGroupStyles.titleBarMain}>
          <div className={subjectGroupStyles.titleStack}>
            <Skeleton className={styles.title} />

            <p className={subjectGroupStyles.subtitle}>{t('subtitle')}</p>
          </div>
        </div>

        <SubjectListFiltersSkeleton aria-hidden="true" className={subjectGroupStyles.filters} />
      </>}
    />

    <DetailViewLoader className={`${subjectGroupStyles.body} ${subjectGroupStyles.loading}`} label={t('loadingLabel')}>
      <SubjectGroupTableSkeleton aria-hidden="true" />
    </DetailViewLoader>
  </div>;
};

export default SubjectGroupSkeleton;
