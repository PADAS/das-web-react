import { useContext, useEffect, useId, useState } from 'react';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import { fetchSubjectGroups, fetchSubjects } from '../../../ducks/subjects';
import { fetchSubjectTypes } from '../../../ducks/subject-types';
import { OTHER_SUBJECT_TYPES_TAB_KEY, selectSubjectTypeTabs } from '../../../selectors/subject-types';
import { selectSubjectTypesSubjects, selectSubjectTypeTrees } from '../../../selectors/subjects';
import { setSubjectTypeTabKey } from '../../../ducks/subjects-tab';
import { SUBJECT_TYPE_TAB_SEARCH_PARAM } from '../utils/constants';
import { TAB_KEYS } from '../../../constants';
import { TrackerContext } from '../../../utils/analytics';
import useNavigate from '../../../hooks/useNavigate';

import DetailViewLoader from '../../DetailViewLoader';
import { ScrollRestoration } from '../../../SidebarScrollContext';
import SubjectListFilters from '../SubjectListFilters';
import SubjectsTabSkeleton from './Skeleton';
import SubjectTree from './SubjectTree';

import * as styles from './styles.module.scss';

const EMPTY_SUBJECT_TYPES = [];

const getSubjectTypeTabSearch = (subjectTypeTabKey) => `?${new URLSearchParams({
  [SUBJECT_TYPE_TAB_SEARCH_PARAM]: subjectTypeTabKey,
})}`;

const SubjectsTab = () => {
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectsTab' });

  const navigate = useNavigate();

  const isSubjectListGrouped = useSelector((state) => state.view.subjectListFilter.grouped);
  const subjectGroupsStatus = useSelector((state) => state.data.subjectGroupsStatus);
  const subjectListText = useSelector((state) => state.view.subjectListFilter.text);
  const subjectsStatus = useSelector((state) => state.data.subjectsStatus);
  const subjectTypesStatus = useSelector((state) => state.data.subjectTypes);
  const subjectTypeTabKey = useSelector((state) => state.view.subjectsTab.subjectTypeTabKey);
  const subjectTypeTabs = useSelector(selectSubjectTypeTabs);

  const tracker = useContext(TrackerContext);

  const tabsId = useId();

  const [isRetryingLoad, setIsRetryingLoad] = useState(false);

  // A type in the Other tab opens that tab.
  const findSubjectTypeTab = (key) => subjectTypeTabs.find((subjectTypeTab) => subjectTypeTab.key === key
    || subjectTypeTab.subjectTypes.some((subjectType) => subjectType.value === key));
  // A link without a known type reopens the tab the user was on last.
  const activeSubjectTypeTab = findSubjectTypeTab(searchParams.get(SUBJECT_TYPE_TAB_SEARCH_PARAM))
    ?? findSubjectTypeTab(subjectTypeTabKey)
    ?? subjectTypeTabs[0];

  const subjectTypesSubjects = useSelector(
    (state) => selectSubjectTypesSubjects(state, activeSubjectTypeTab?.subjectTypes ?? EMPTY_SUBJECT_TYPES)
  );
  const subjectTypeTrees = useSelector(
    (state) => selectSubjectTypeTrees(state, activeSubjectTypeTab?.subjectTypes ?? EMPTY_SUBJECT_TYPES)
  );

  const getSubjectTypeTabTitle = (subjectTypeTab) => subjectTypeTab.key === OTHER_SUBJECT_TYPES_TAB_KEY
    ? t('otherSubjectTypesTabTitle')
    : subjectTypeTab.subjectTypes[0].display;
  const hasLoadError = !!subjectTypesStatus.error || !!subjectGroupsStatus.error || !!subjectsStatus.error;
  const hasLoaded = subjectTypesStatus.isLoaded && subjectGroupsStatus.isLoaded && subjectsStatus.isLoaded;
  const isSearching = !!subjectListText.trim();

  const onRetryButtonClick = async () => {
    setIsRetryingLoad(true);

    await Promise.all([
      subjectTypesStatus.error && dispatch(fetchSubjectTypes()),
      subjectGroupsStatus.error && dispatch(fetchSubjectGroups()),
      subjectsStatus.error && dispatch(fetchSubjects()),
    ]);

    setIsRetryingLoad(false);

    tracker.track('Retry loading the subjects');
  };

  // The tab list moves with the arrow keys only, so it takes Home and End here.
  const onTabListKeyDown = (event) => {
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();

      onTabSelect((event.key === 'Home' ? subjectTypeTabs[0] : subjectTypeTabs.at(-1)).key);
    }
  };

  const onTabSelect = (selectedSubjectTypeTabKey) => {
    navigate(getSubjectTypeTabSearch(selectedSubjectTypeTabKey), { replace: true });

    tracker.track('Open a subject type tab', selectedSubjectTypeTabKey);
  };

  // The router commits the URL in a transition, after the tab list has already
  // refocused the old tab, so the focus catches up with the selection here.
  useEffect(() => {
    if (document.activeElement?.id.startsWith(`${tabsId}-tab-`)) {
      document.getElementById(`${tabsId}-tab-${activeSubjectTypeTab?.key}`)?.focus();
    }
  }, [activeSubjectTypeTab?.key, tabsId]);

  // A narrow screen scrolls the tabs, which could leave the open one out of view.
  useEffect(() => {
    if (hasLoaded) {
      document.getElementById(`${tabsId}-tab-${activeSubjectTypeTab?.key}`)
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeSubjectTypeTab?.key, hasLoaded, tabsId]);

  useEffect(() => {
    if (activeSubjectTypeTab) {
      dispatch(setSubjectTypeTabKey(activeSubjectTypeTab.key));
    }
  }, [activeSubjectTypeTab, dispatch]);

  useEffect(() => {
    if (activeSubjectTypeTab && activeSubjectTypeTab.key !== searchParams.get(SUBJECT_TYPE_TAB_SEARCH_PARAM)) {
      navigate(getSubjectTypeTabSearch(activeSubjectTypeTab.key), { replace: true });
    }
  }, [activeSubjectTypeTab, navigate, searchParams]);

  useEffect(() => {
    if (!subjectsStatus.isLoaded && !subjectsStatus.isLoading) {
      dispatch(fetchSubjects());
    }
  }, [dispatch, subjectsStatus.isLoaded, subjectsStatus.isLoading]);

  const renderContent = () => {
    if (isRetryingLoad || !hasLoaded) {
      return <DetailViewLoader className={styles.loader} label={t('loadingLabel')}>
        <SubjectsTabSkeleton
          isGrouped={isSubjectListGrouped}
          subjectTypeTabTitles={subjectTypesStatus.isLoaded ? subjectTypeTabs.map(getSubjectTypeTabTitle) : undefined}
        />
      </DetailViewLoader>;
    }
    if (hasLoadError) {
      return <div className={styles.loadError}>
        <p className={styles.message} role="alert">{t('loadErrorMessage')}</p>

        <button className={styles.retryButton} onClick={onRetryButtonClick} type="button">
          {t('retryButtonLabel')}
        </button>
      </div>;
    }
    if (!subjectTypeTabs.length) {
      return <p className={styles.message}>{t('noSubjectTypesMessage')}</p>;
    }
    return <Tabs
      activeKey={activeSubjectTypeTab.key}
      aria-label={t('tabsLabel')}
      className={styles.tabs}
      id={tabsId}
      mountOnEnter
      onKeyDown={onTabListKeyDown}
      onSelect={onTabSelect}
      transition={false}
      unmountOnExit
      variant="underline"
    >
      {subjectTypeTabs.map((subjectTypeTab) => <Tab
        className={styles.tab}
        eventKey={subjectTypeTab.key}
        key={subjectTypeTab.key}
        title={getSubjectTypeTabTitle(subjectTypeTab)}
      >
        <SubjectListFilters className={styles.filters} />

        <ScrollRestoration
          className={styles.treeContainer}
          namespace={`${TAB_KEYS.SUBJECTS}-${subjectTypeTab.key}`}
        >
          {subjectTypesSubjects.length > 0
            ? <SubjectTree
              isInitiallyExpanded={isSearching}
              // Searching remounts the tree to expand every row, and clearing the
              // search remounts it to collapse them again.
              key={`${isSearching}`}
              subjects={subjectTypesSubjects}
              subjectType={subjectTypeTab.key === OTHER_SUBJECT_TYPES_TAB_KEY ? null : subjectTypeTab.subjectTypes[0]}
              subjectTypeTrees={subjectTypeTrees}
            />
            : <p className={styles.message}>{t(isSearching ? 'noMatchingSubjectsMessage' : 'noSubjectsMessage')}</p>}
        </ScrollRestoration>
      </Tab>)}
    </Tabs>;
  };

  return <div className={styles.subjectsTab}>{renderContent()}</div>;
};

export default SubjectsTab;
