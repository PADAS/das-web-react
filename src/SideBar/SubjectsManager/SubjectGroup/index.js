import { useEffect, useMemo, useRef } from 'react';
import uniqBy from 'lodash/uniqBy';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import { fetchSubjectSubtypeSchema } from '../../../ducks/subject-subtype-schemas';
import {
  selectFeaturedFieldsBySubjectSubtypeValue,
  selectSubjectSubtypesByValue,
} from '../../../selectors/subject-types';
import { selectSubjectGroup, selectSubjectGroupTables } from '../../../selectors/subjects';
import { TAB_KEYS } from '../../../constants';
import useNavigate from '../../../hooks/useNavigate';

import DetailViewHeader from '../../DetailViewHeader';
import DetailViewLoader from '../../DetailViewLoader';
import SubjectGroupTable from './SubjectGroupTable';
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
  const subjectGroupTables = useSelector((state) => selectSubjectGroupTables(state, subjectGroupId));
  const subjectListText = useSelector((state) => state.view.subjectListFilter.text);
  const subjectSubtypeSchemas = useSelector((state) => state.data.subjectSubtypeSchemas);
  const subjectSubtypesByValue = useSelector(selectSubjectSubtypesByValue);
  const subjectTypesStatus = useSelector((state) => state.data.subjectTypes);

  const titleRef = useRef(null);

  const isLoaded = !!subjectGroup && subjectTypesStatus.isLoaded;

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

  // A group can hold subjects of several subtypes, and its tables feature the
  // fields of each subject they list.
  useEffect(() => {
    new Set(
      subjectGroupTables.flatMap((subjectGroupTable) => subjectGroupTable.childSubjects)
        .map((subject) => subject.subject_subtype)
    ).forEach((subjectSubtypeValue) => {
      if (subjectSubtypesByValue.has(subjectSubtypeValue) && !subjectSubtypeSchemas[subjectSubtypeValue]) {
        dispatch(fetchSubjectSubtypeSchema(subjectSubtypeValue));
      }
    });
  }, [dispatch, subjectGroupTables, subjectSubtypeSchemas, subjectSubtypesByValue]);

  // Until the types load, every subject reads as one of a disabled subtype.
  if (!isLoaded) {
    return <DetailViewLoader label={t('loadingLabel')} />;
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
    <div className={styles.body} key={subjectGroup.id}>{renderBody()}</div>
  </div>;
};

export default SubjectGroup;
