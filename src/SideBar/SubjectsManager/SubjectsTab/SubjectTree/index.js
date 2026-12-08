import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { renderSubjectTreeBranches } from './SubjectTreeBranch';

import SubjectsMapActions from '../../SubjectsMapActions';
import SubjectsVisibilityCheckbox from '../../SubjectsVisibilityCheckbox';
import SubjectTreeLeaf from './SubjectTreeLeaf';

import * as styles from './styles.module.scss';

// A tab of one subject type lists its subject groups, then its subjects in no
// group, under a row for all its subjects; the Other tab lists its types.
const SubjectTree = ({ isInitiallyExpanded, subjects, subjectType = null, subjectTypeTrees }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectsTab.subjectTree' });

  const isSubjectListGrouped = useSelector((state) => state.view.subjectListFilter.grouped);

  const renderSubjectTreeLeaf = (subject) => <SubjectTreeLeaf key={subject.id} level={0} subject={subject} />;

  const renderGroupedList = () => subjectType
    ? subjectTypeTrees.flatMap((subjectTypeTree) => [
      ...renderSubjectTreeBranches(subjectTypeTree.childGroups, 0, isInitiallyExpanded),
      ...subjectTypeTree.childSubjects.map(renderSubjectTreeLeaf),
    ])
    : renderSubjectTreeBranches(subjectTypeTrees, 0, isInitiallyExpanded);

  return <ul aria-label={t('listLabel')} className={styles.subjectTree}>
    {!!subjectType && <li className={`${styles.allSubjectsRow} ${isSubjectListGrouped ? '' : styles.ungrouped}`}>
      <SubjectsVisibilityCheckbox
        aria-label={t('visibilityCheckboxLabel', {
          name: t('allSubjectsOfTypeLabel', { subjectType: subjectType.display }),
        })}
        subjects={subjects}
      />

      <span className={styles.name}>{t('allSubjectsOfTypeLabel', { subjectType: subjectType.display })}</span>

      <SubjectsMapActions
        name={t('allSubjectsOfTypeLabel', { subjectType: subjectType.display })}
        showsJumpButton={false}
        subjects={subjects}
      />
    </li>}

    {isSubjectListGrouped
      ? renderGroupedList()
      : subjects.map(renderSubjectTreeLeaf)}
  </ul>;
};

export default SubjectTree;
