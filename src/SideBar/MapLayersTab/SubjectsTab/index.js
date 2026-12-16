import { useContext, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { calcDisplayNameForSubject, getUniqueSubjectGroupSubjects } from '../../../utils/subjects';
import { fetchSubjectGroups } from '../../../ducks/subjects';
import { hideSubjects, showSubjects } from '../../../ducks/map-layer-filter';
import { MAP_LAYERS_CATEGORY, trackEventFactory } from '../../../utils/analytics';
import { MapContext } from '../../../MapContext';
import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../../constants';
import {
  selectHydratedSubjectGroupsWithLastPositionTime,
  selectIsSubjectGroupListLoading,
} from '../../../selectors/subjects';

import CheckableList from '../../../CheckableList';
import Content from './Content';
import DetailViewLoader from '../../DetailViewLoader';
import LoadError from '../LoadError';
import SubjectListItem from './SubjectListItem';
import SubjectsTabSkeleton from './Skeleton';

import * as styles from '../styles.module.scss';

const mapLayerTracker = trackEventFactory(MAP_LAYERS_CATEGORY);

const filterSubjectsByTextAndEmptySubjectGroupsRecursively = (subjectGroup, filterText) => {
  let newSubjectGroup = { ...subjectGroup };
  if (newSubjectGroup.subjects && filterText) {
    // If the current subject group has subjects and there is a filter text,
    // filter the subjects that match the text.
    const lowerCaseFilterText = filterText.toLowerCase();
    newSubjectGroup.subjects = subjectGroup.subjects.filter(
      (subject) =>
        calcDisplayNameForSubject(subject)
          .toLowerCase()
          .includes(lowerCaseFilterText)
    );
  }

  if (newSubjectGroup.subgroups) {
    // If the current subject group has sub-groups, filter them recursively and
    // remove the ones that are empty after the filtering.
    newSubjectGroup.subgroups = newSubjectGroup.subgroups
      .map((subjectSubgroup) => filterSubjectsByTextAndEmptySubjectGroupsRecursively(subjectSubgroup, filterText))
      .filter((subjectSubgroup) => subjectSubgroup.subjects.length > 0 || !!subjectSubgroup.subgroups.length > 0);
  }

  return newSubjectGroup;
};

const alphabeticCompareFunction = (sortDirection) => (itemA, itemB) => {
  const itemASortValue = calcDisplayNameForSubject(itemA).toLowerCase();
  const itemBSortValue = calcDisplayNameForSubject(itemB).toLowerCase();

  if (itemASortValue > itemBSortValue) {
    return sortDirection === SORT_DIRECTION.down ? 1 : -1;
  }
  return sortDirection === SORT_DIRECTION.down ? -1 : 1;
};

const lastUpdateCompareFunction = (sortDirection) => (itemA, itemB) => {
  const itemALastPositionTime = itemA.lastPositionTime || itemA.last_position?.properties?.coordinateProperties?.time;
  const itemBLastPositionTime = itemB.lastPositionTime || itemB.last_position?.properties?.coordinateProperties?.time;

  // Subjects that don't have a last position time will always be put at the
  // bottom of the ones that do.
  if (!itemALastPositionTime) {
    return 1;
  }
  if (!itemBLastPositionTime) {
    return -1;
  }

  if (itemBLastPositionTime > itemALastPositionTime) {
    return sortDirection === SORT_DIRECTION.down ? 1 : -1;
  }
  return sortDirection === SORT_DIRECTION.down ? -1 : 1;
};

const SubjectsTab = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('layers', { keyPrefix: 'layerList' });

  const haveSubjectGroupsFailed = useSelector((state) => !!state.data.subjectGroupsStatus.error);
  const isSubjectGroupListLoading = useSelector(selectIsSubjectGroupListLoading);
  const mapLayerFilter = useSelector((state) => state.data.mapLayerFilter);
  const subjectGroups = useSelector(selectHydratedSubjectGroupsWithLastPositionTime);

  const map = useContext(MapContext);

  const filteredSubjectGroups = useMemo(
    () => subjectGroups
      .map((subjectGroup) => filterSubjectsByTextAndEmptySubjectGroupsRecursively(subjectGroup, mapLayerFilter.text))
      .filter((subjectGroup) => subjectGroup.subgroups.length > 0 || subjectGroup.subjects.length > 0),
    [mapLayerFilter.text, subjectGroups]
  );

  const flatSubjectGroups = useMemo(() => {
    if (!mapLayerFilter.grouped) {
      // If the user turned off the group option, flatten the subjects from the
      // subject groups recursively.
      const flattenSubjectGroupsRecursively = (subjectGroup) => subjectGroup.subgroups.reduce(
        (accumulator, subGroup) => [...accumulator, ...flattenSubjectGroupsRecursively(subGroup)],
        [...subjectGroup.subjects]
      );
      const flatSubjectGroups = filteredSubjectGroups.reduce(
        (accumulator, subjectGroup) => [...accumulator, ...flattenSubjectGroupsRecursively(subjectGroup)],
        [],
      );

      // Remove duplicates.
      const flatSubjectGroupsMappedById = flatSubjectGroups.reduce(
        (accumulator, subject) => {
          if (!accumulator[subject.id]) {
            accumulator[subject.id] = subject;
          }
          return accumulator;
        },
        {}
      );
      return Object.values(flatSubjectGroupsMappedById);
    }

    return null;
  }, [filteredSubjectGroups, mapLayerFilter.grouped]);

  const sortedSubjectGroups = useMemo(() => {
    const compareFunction = mapLayerFilter.sortBy === MAP_LAYER_SORT_VALUES.LAST_UPDATE
      ? lastUpdateCompareFunction(mapLayerFilter.sortDirection)
      : alphabeticCompareFunction(mapLayerFilter.sortDirection);

    if (flatSubjectGroups) {
      // If the subject groups were flattened, sort the flat array of subjects.
      return flatSubjectGroups.sort(compareFunction);
    }

    const sortSubjectGroupsRecursively = (subjectGroup) => {
      // Start by recursively sorting the content of the sub-groups.
      subjectGroup.subgroups.forEach((subjectSubgroup) => sortSubjectGroupsRecursively(subjectSubgroup));

      // Sort sub-groups and subjects of the current subject group.
      subjectGroup.subgroups.sort(compareFunction);
      subjectGroup.subjects.sort(compareFunction);
    };

    // Sort the content of each subject group.
    filteredSubjectGroups.forEach((subjectGroup) => sortSubjectGroupsRecursively(subjectGroup));

    // Finally, sort the first level subject groups themselves.
    return filteredSubjectGroups.sort(compareFunction);
  }, [filteredSubjectGroups, flatSubjectGroups, mapLayerFilter.sortBy, mapLayerFilter.sortDirection]);

  const isSubjectVisible = (subject) => !mapLayerFilter.hiddenSubjectIDs.includes(subject.id);

  const isSubjectGroupFullyVisible = (subjectGroup) => !getUniqueSubjectGroupSubjects(subjectGroup)
    .some((subject) => !isSubjectVisible(subject));

  const isSubjectGroupPartiallyVisible = (subjectGroup) => {
    const subjects = getUniqueSubjectGroupSubjects(subjectGroup);

    return subjects.some((subject) => isSubjectVisible(subject))
      && subjects.some((subject) => !isSubjectVisible(subject));
  };

  const onSubjectCheckClick = (subject) => dispatch(isSubjectVisible(subject)
    ? hideSubjects(subject.id)
    : showSubjects(subject.id));

  const onSubjectGroupCheckClick = (subjectGroup) => {
    const subjectIds = getUniqueSubjectGroupSubjects(subjectGroup).map((subject) => subject.id);

    if (isSubjectGroupFullyVisible(subjectGroup)) {
      dispatch(hideSubjects(...subjectIds));

      mapLayerTracker.track('Uncheck Group Map Layer checkbox', `Group:${subjectGroup.name}`);
    } else {
      dispatch(showSubjects(...subjectIds));

      mapLayerTracker.track('Check Group Map Layer checkbox', `Group:${subjectGroup.name}`);
    }
  };

  const onRetry = () => {
    mapLayerTracker.track('Retry loading subjects');

    dispatch(fetchSubjectGroups());
  };

  if (isSubjectGroupListLoading) {
    return <DetailViewLoader className={styles.loader} label={t('subjectsLoadingLabel')}>
      <SubjectsTabSkeleton isGrouped={mapLayerFilter.grouped} />
    </DetailViewLoader>;
  }

  return <>
    {haveSubjectGroupsFailed && <LoadError message={t('subjectsLoadErrorMessage')} onRetry={onRetry} />}

    {sortedSubjectGroups.length > 0 && (mapLayerFilter.grouped ? <CheckableList
      className={styles.list}
      id="subjectgroups"
      itemFullyChecked={isSubjectGroupFullyVisible}
      itemComponent={Content}
      itemPartiallyChecked={isSubjectGroupPartiallyVisible}
      itemProps={{
        hiddenSubjectIDs: mapLayerFilter.hiddenSubjectIDs,
        listLevel: 0,
        map,
        onGroupCheckClick: onSubjectGroupCheckClick,
        onSubjectCheckClick,
        subjectFilterEnabled: mapLayerFilter.text.length > 0,
        subjectIsVisible: isSubjectVisible,
      }}
      items={sortedSubjectGroups}
      onCheckClick={onSubjectGroupCheckClick}
    /> : <CheckableList
      className={styles.flatCheckableList}
      items={sortedSubjectGroups}
      itemFullyChecked={isSubjectVisible}
      onCheckClick={onSubjectCheckClick}
      itemComponent={SubjectListItem}
    />)}
  </>;
};

export default SubjectsTab;
