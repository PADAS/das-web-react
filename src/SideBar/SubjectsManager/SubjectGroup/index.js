import { useEffect, useMemo, useRef, useState } from 'react';
import uniqBy from 'lodash/uniqBy';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import { fetchSubjectSubtypeSchema } from '../../../ducks/subject-subtype-schemas';
import { selectFeaturedFieldsBySubjectSubtypeValue } from '../../../selectors/subject-types';
import {
  selectSubjectGroup,
  selectSubjectGroupSubjectSubtypeValues,
  selectSubjectGroupTables,
} from '../../../selectors/subjects';
import { TAB_KEYS } from '../../../constants';
import useNavigate from '../../../hooks/useNavigate';

import DetailViewHeader from '../../DetailViewHeader';
import DetailViewLoader from '../../DetailViewLoader';
import SubjectGroupSkeleton from './Skeleton';
import SubjectGroupTable from './SubjectGroupTable';
import SubjectGroupTableSkeleton from './SubjectGroupTable/Skeleton';
import SubjectListFilters from '../SubjectListFilters';
import SubjectsMapActions from '../SubjectsMapActions';

import * as styles from './styles.module.scss';

const SubjectGroup = () => {
  const dispatch = useDispatch();
  const { subjectGroupId } = useParams();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectGroup' });

  const navigate = useNavigate();

  const featuredFieldsBySubjectSubtypeValue = useSelector(selectFeaturedFieldsBySubjectSubtypeValue);
  const subjectGroup = useSelector((state) => selectSubjectGroup(state, subjectGroupId));
  const subjectGroupsStatus = useSelector((state) => state.data.subjectGroupsStatus);
  const subjectGroupSubjectSubtypeValues = useSelector(
    (state) => selectSubjectGroupSubjectSubtypeValues(state, subjectGroupId)
  );
  const subjectGroupTables = useSelector((state) => selectSubjectGroupTables(state, subjectGroupId));
  const subjectListText = useSelector((state) => state.view.subjectListFilter.text);
  const subjectSubtypeSchemas = useSelector((state) => state.data.subjectSubtypeSchemas);
  const subjectTypesStatus = useSelector((state) => state.data.subjectTypes);

  const titleRef = useRef(null);

  const [shownSubjectGroupId, setShownSubjectGroupId] = useState(null);

  const areSubjectSubtypeSchemasLoaded = subjectGroupSubjectSubtypeValues
    .every((subjectSubtypeValue) => subjectSubtypeSchemas[subjectSubtypeValue]?.isLoading === false);
  const areTablesShown = shownSubjectGroupId === subjectGroupId;
  const isLoaded = !!subjectGroup && subjectTypesStatus.isLoaded;

  // The tables wait for their featured fields rather than gaining columns, but
  // only once: a subject joining later must not take away the user's place.
  if (isLoaded && areSubjectSubtypeSchemasLoaded && !areTablesShown) {
    setShownSubjectGroupId(subjectGroupId);
  }

  const subjects = useMemo(
    () => uniqBy(subjectGroupTables.flatMap((subjectGroupTable) => subjectGroupTable.subjects), 'id'),
    [subjectGroupTables]
  );

  const renderBody = () => {
    if (!subjectGroupTables.length) {
      return <p className={styles.message}>
        {t(subjectListText.trim() ? 'noMatchingSubjectsMessage' : 'noSubjectsMessage')}
      </p>;
    }
    // The page's title already heads the group's own subjects.
    return subjectGroupTables.map((subjectGroupTable) => <SubjectGroupTable
      featuredFieldsBySubjectSubtypeValue={featuredFieldsBySubjectSubtypeValue}
      hasHeader={subjectGroupTable.id !== subjectGroup.id}
      key={subjectGroupTable.id}
      subjectGroup={subjectGroupTable}
    />);
  };

  // The link that opened the page is gone, so its title takes the focus.
  useEffect(() => {
    titleRef.current?.focus();
  }, [isLoaded, subjectGroup?.id]);

  // The tab explains a failure to load the groups or the types.
  useEffect(() => {
    if ((subjectGroupsStatus.isLoaded && !subjectGroup) || subjectTypesStatus.error) {
      navigate(`/${TAB_KEYS.SUBJECTS}`, { replace: true });
    }
  }, [navigate, subjectGroup, subjectGroupsStatus.isLoaded, subjectTypesStatus.error]);

  useEffect(() => {
    subjectGroupSubjectSubtypeValues.forEach((subjectSubtypeValue) => {
      if (!subjectSubtypeSchemas[subjectSubtypeValue]) {
        dispatch(fetchSubjectSubtypeSchema(subjectSubtypeValue));
      }
    });
  }, [dispatch, subjectGroupSubjectSubtypeValues, subjectSubtypeSchemas]);

  // Until the types load, every subject reads as one of a disabled subtype.
  if (!isLoaded) {
    return <SubjectGroupSkeleton />;
  }
  return <div className={styles.subjectGroup}>
    <DetailViewHeader
      breadcrumbLabel={t('breadcrumbLabel')}
      crumbs={[
        { label: t('subjectsCrumbLabel'), to: `/${TAB_KEYS.SUBJECTS}` },
        { label: t('subjectGroupCrumbLabel', { name: subjectGroup.name }) },
      ]}
      renderActions={() => <SubjectsMapActions name={subjectGroup.name} subjects={subjects} />}
      renderTitleBar={() => <>
        <div className={styles.titleBarMain}>
          <div className={styles.titleStack}>
            <h2 className={styles.title} ref={titleRef} tabIndex={-1}>{subjectGroup.name}</h2>

            <p className={styles.subtitle}>{t('subtitle')}</p>
          </div>
        </div>

        <SubjectListFilters className={styles.filters} />
      </>}
    />

    {/* Another group's page opens at its top. */}
    {areTablesShown
      ? <div className={styles.body} key={subjectGroup.id}>{renderBody()}</div>
      : <DetailViewLoader className={`${styles.body} ${styles.loading}`} label={t('loadingLabel')}>
        <SubjectGroupTableSkeleton aria-hidden="true" />
      </DetailViewLoader>}
  </div>;
};

export default SubjectGroup;
