import { useContext, useId, useState } from 'react';
import Collapse from 'react-bootstrap/Collapse';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ChevronIcon } from '../../../../../common/images/icons/arrow-down-simple.svg';

import { ROW_CONTROL_SELECTOR, SUBJECT_GROUPS_PATH_SEGMENT } from '../../../utils/constants';
import { setSubjectTreeNodeExpanded } from '../../../../../ducks/subjects-tab';
import { TAB_KEYS } from '../../../../../constants';
import { TrackerContext } from '../../../../../utils/analytics';
import useNavigate from '../../../../../hooks/useNavigate';

import Link from '../../../../../Link';
import SubjectsMapActions from '../../../SubjectsMapActions';
import SubjectsVisibilityCheckbox from '../../../SubjectsVisibilityCheckbox';
import SubjectTreeLeaf from '../SubjectTreeLeaf';

import * as styles from './styles.module.scss';

export const renderSubjectTreeBranches = (nodes, level, isInitiallyExpanded) => nodes.map((node) => <SubjectTreeBranch
  isInitiallyExpanded={isInitiallyExpanded}
  key={node.id}
  level={level}
  node={node}
/>);

const SubjectTreeBranch = ({ isInitiallyExpanded, level, node }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectsTab.subjectTree' });

  const navigate = useNavigate();

  const wasExpandedByUser = useSelector((state) => !!state.view.subjectsTab.expandedSubjectTreeNodeIds[node.id]);

  const tracker = useContext(TrackerContext);

  const childListId = useId();

  const [isExpanded, setIsExpanded] = useState(isInitiallyExpanded || wasExpandedByUser);
  // The row keeps the line it draws over its child list until the list closes.
  const [isChildListShown, setIsChildListShown] = useState(isExpanded);

  // Only group rows have a page; the type rows of the Other tab have none.
  const subjectGroupPath = node.subjectGroupId
    ? `/${TAB_KEYS.SUBJECTS}/${SUBJECT_GROUPS_PATH_SEGMENT}/${node.subjectGroupId}`
    : null;

  const onExpandButtonClick = () => {
    setIsExpanded(!isExpanded);

    // A search expands every row for the moment, which leaves the rows the
    // user expanded as they were.
    if (!isInitiallyExpanded) {
      dispatch(setSubjectTreeNodeExpanded(node.id, !isExpanded));
    }

    tracker.track(isExpanded ? 'Collapse a subject list row' : 'Expand a subject list row');
  };

  // The row's controls act on it in place, and its menus open through portals
  // from outside the row.
  const onSubjectGroupRowClick = (event) => {
    if (event.currentTarget.contains(event.target) && !event.target.closest(ROW_CONTROL_SELECTOR)) {
      navigate(subjectGroupPath);

      tracker.track('Open a subject group');
    }
  };

  return <li>
    <div
      className={`${styles.subjectTreeBranch} ${isChildListShown ? styles.expanded : ''} ${
        subjectGroupPath ? styles.navigable : ''
      }`}
      onClick={subjectGroupPath ? onSubjectGroupRowClick : undefined}
      style={{ '--subject-tree-level': level }}
    >
      <SubjectsVisibilityCheckbox
        aria-label={t('visibilityCheckboxLabel', { name: node.name })}
        subjects={node.subjects}
      />

      {subjectGroupPath
        ? <Link
          className={styles.name}
          onClick={() => tracker.track('Open a subject group')}
          title={node.name}
          to={subjectGroupPath}
        >
          {node.name}
        </Link>
        : <span className={styles.name} title={node.name}>{node.name}</span>}

      <SubjectsMapActions name={node.name} showsJumpButton={false} subjects={node.subjects} />

      <button
        aria-controls={isExpanded ? childListId : undefined}
        aria-expanded={isExpanded}
        aria-label={t('expandButtonLabel', { name: node.name })}
        className={styles.expandButton}
        onClick={onExpandButtonClick}
        title={t('expandButtonLabel', { name: node.name })}
        type="button"
      >
        <ChevronIcon aria-hidden="true" />
      </button>
    </div>

    <Collapse
      in={isExpanded}
      mountOnEnter
      onEnter={() => setIsChildListShown(true)}
      onExited={() => setIsChildListShown(false)}
      unmountOnExit
    >
      <ul className={styles.childList} id={childListId}>
        {renderSubjectTreeBranches(node.childGroups, level + 1, isInitiallyExpanded)}

        {node.childSubjects.map((subject) => <SubjectTreeLeaf key={subject.id} level={level + 1} subject={subject} />)}
      </ul>
    </Collapse>
  </li>;
};

export default SubjectTreeBranch;
