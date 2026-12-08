import { useContext, useEffect, useMemo, useState } from 'react';
import debounce from 'lodash/debounce';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import {
  setSubjectListGrouped,
  setSubjectListSortBy,
  setSubjectListSortDirection,
  setSubjectListText,
} from '../../../ducks/subject-list-filter';
import { TrackerContext } from '../../../utils/analytics';

import SearchBar from '../../../SearchBar';
import SidebarListSortingControls from '../../SidebarListSortingControls';

import * as styles from './styles.module.scss';

export const TEXT_FILTER_DEBOUNCE_DELAY = 200;

const SubjectListFilters = ({ className = '' }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectListFilters' });

  const subjectListFilter = useSelector((state) => state.view.subjectListFilter);

  const tracker = useContext(TrackerContext);

  const [text, setText] = useState(subjectListFilter.text);

  const setSubjectListTextDebounced = useMemo(
    () => debounce((searchText) => dispatch(setSubjectListText(searchText)), TEXT_FILTER_DEBOUNCE_DELAY),
    [dispatch]
  );

  const onClearSearch = () => {
    setText('');

    setSubjectListTextDebounced.cancel();
    dispatch(setSubjectListText(''));

    tracker.track('Clear the subject search');
  };

  const onGroupedChange = (grouped) => {
    dispatch(setSubjectListGrouped(grouped));

    tracker.track(grouped ? 'Group the subject list' : 'Ungroup the subject list');
  };

  const onSearchChange = (event) => {
    setText(event.target.value);

    setSubjectListTextDebounced(event.target.value);

    tracker.track('Change the subject search');
  };

  const onSortByChange = (sortBy) => {
    dispatch(setSubjectListSortBy(sortBy));

    tracker.track('Sort the subject list', sortBy);
  };

  const onSortDirectionChange = (sortDirection) => {
    dispatch(setSubjectListSortDirection(sortDirection));

    tracker.track('Change the subject sort direction', sortDirection);
  };

  useEffect(() => () => setSubjectListTextDebounced.flush(), [setSubjectListTextDebounced]);

  return <div
    aria-label={t('searchLandmarkLabel')}
    className={`${styles.subjectListFilters} ${className}`}
    role="search"
  >
    <SearchBar
      aria-label={t('searchBarLabel')}
      className={styles.searchBar}
      onChange={onSearchChange}
      onClear={onClearSearch}
      placeholder={t('searchBarPlaceholder')}
      value={text}
    />

    <SidebarListSortingControls
      className={styles.sortingControls}
      grouped={subjectListFilter.grouped}
      onGroupedChange={onGroupedChange}
      onSortByChange={onSortByChange}
      onSortDirectionChange={onSortDirectionChange}
      sortBy={subjectListFilter.sortBy}
      sortDirection={subjectListFilter.sortDirection}
    />
  </div>;
};

export default SubjectListFilters;
