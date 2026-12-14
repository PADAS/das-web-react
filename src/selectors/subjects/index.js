import { createSelector } from 'reselect';
import { featureCollection } from '@turf/turf';
import uniqBy from 'lodash/uniqBy';

import {
  addDefaultStatusValue,
  calcDisplayNameForSubject,
  getSubjectLastUpdateTime,
  getUniqueSubjectGroupSubjects,
  isGearSubjectSubtype,
  markSubjectFeaturesWithActivePatrols,
  pinMapSubjectsToVirtualPosition,
  subjectIsStatic,
} from '../../utils/subjects';
import { addPropsToGeoJsonByKey } from '../../utils/map';
import {
  MAP_LAYER_SORT_VALUES,
  PERMISSION_KEYS,
  PERMISSIONS,
  SORT_DIRECTION,
  SYSTEM_CONFIG_FLAGS,
} from '../../constants';
import { selectActiveUserPermissions } from '../user';
import { selectSubjectSubtypesByValue } from '../subject-types';

const EMPTY_SUBJECT_LIST_NODES = [];
const EMPTY_SUBJECT_SUBTYPE_VALUES = [];

const selectHeatmapSubjectIDs = (state) => state.view.heatmapSubjectIDs;
const selectHiddenSubjectIDs = (state) => state.data.mapLayerFilter.hiddenSubjectIDs;
const selectMapSubjects = (state) => state.data.mapSubjects.subjects;
const selectPatrolsUserPermissions = (state) => selectActiveUserPermissions(state)[PERMISSION_KEYS.PATROLS];
const selectShowInactiveRadios = (state) => state.view.showInactiveRadios;
const selectSubjectGroups = (state) => state.data.subjectGroups;
const selectSubjectGroupsStatus = (state) => state.data.subjectGroupsStatus;
const selectSubjectListFilter = (state) => state.view.subjectListFilter;
const selectSubjectStore = (state) => state.data.subjectStore;
const selectSubjectTrackState = (state) => state.view.subjectTrackState;
const selectSystemConfig = (state) => state.view.systemConfig;
const selectTimeSliderState = (state) => state.view.timeSliderState;
const selectTracks = (state) => state.data.tracks;

// Numeric collation keeps "Rhino 2" ahead of "Rhino 10".
const NAME_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const getSubjectLastUpdateTimestamp = (subject) => Date.parse(getSubjectLastUpdateTime(subject));

const sortSubjects = (subjects, subjectListFilter) => {
  const directionFactor = subjectListFilter.sortDirection === SORT_DIRECTION.down ? 1 : -1;

  if (subjectListFilter.sortBy === MAP_LAYER_SORT_VALUES.LAST_UPDATE) {
    // Subjects never updated go last in either direction.
    return subjects
      .map((subject) => ({ subject, timestamp: getSubjectLastUpdateTimestamp(subject) }))
      .sort((entry, otherEntry) => {
        const hasTimestamp = Number.isFinite(entry.timestamp);
        const otherHasTimestamp = Number.isFinite(otherEntry.timestamp);

        return hasTimestamp && otherHasTimestamp
          ? (otherEntry.timestamp - entry.timestamp) * directionFactor
          : Number(otherHasTimestamp) - Number(hasTimestamp);
      })
      .map((entry) => entry.subject);
  }

  return [...subjects].sort((subject, otherSubject) => NAME_COLLATOR.compare(
    calcDisplayNameForSubject(subject),
    calcDisplayNameForSubject(otherSubject)
  ) * directionFactor);
};

const matchEverything = () => true;

// A search ignores case and accents, so "zebre" finds "Zèbre".
const normalizeSearchText = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const createNameMatcher = (text) => {
  const normalizedText = normalizeSearchText(text.trim());

  return (name) => !normalizedText || normalizeSearchText(name).includes(normalizedText);
};

// DAS lists only enabled types and subtypes, so disabling either hides its
// subjects.
const createSubjectSubtypeMatcher = (subjectSubtypesByValue) => (subject) =>
  subjectSubtypesByValue.has(subject.subject_subtype);

const createSubjectTypeMatcher = (subjectTypes, subjectSubtypesByValue) => {
  const subjectTypeValues = new Set(subjectTypes.map((subjectType) => subjectType.value));

  return (subject) => subjectTypeValues.has(subjectSubtypesByValue.get(subject.subject_subtype)?.subject_type);
};

// Groups keep their order whatever the sort, which moves only subjects.
const sortSubjectGroups = (subjectGroups) => [...subjectGroups].sort(
  (subjectGroup, otherSubjectGroup) => NAME_COLLATOR.compare(subjectGroup.name, otherSubjectGroup.name)
);

// A group can sit under several others, so a row is identified by its path.
const buildSubjectGroupNodes = (subjectGroups, isSubjectIncluded, nameMatchesText, subjectListFilter, parentNodeId) =>
  sortSubjectGroups(subjectGroups)
    .map((subjectGroup) => {
      const id = `${parentNodeId}/${subjectGroup.id}`;
      const nameMatchesTextUnderGroup = nameMatchesText(subjectGroup.name) ? matchEverything : nameMatchesText;
      const childGroups = buildSubjectGroupNodes(
        subjectGroup.subgroups,
        isSubjectIncluded,
        nameMatchesTextUnderGroup,
        subjectListFilter,
        id
      );
      const childSubjects = sortSubjects(
        subjectGroup.subjects.filter((subject) => isSubjectIncluded(subject)
          && nameMatchesTextUnderGroup(calcDisplayNameForSubject(subject))),
        subjectListFilter
      );

      return {
        childGroups,
        childSubjects,
        id,
        name: subjectGroup.name,
        subjectGroupId: subjectGroup.id,
        subjects: uniqBy([...childSubjects, ...childGroups.flatMap((childGroup) => childGroup.subjects)], 'id'),
      };
    })
    .filter((subjectGroupNode) => subjectGroupNode.subjects.length > 0);

const findSubjectGroup = (subjectGroups, subjectGroupId) => subjectGroups.reduce(
  (foundSubjectGroup, subjectGroup) => foundSubjectGroup
    ?? (subjectGroup.id === subjectGroupId ? subjectGroup : findSubjectGroup(subjectGroup.subgroups, subjectGroupId)),
  null
);

const getSubjectGroupSubjectIDs = (subjectGroups) => subjectGroups.flatMap(
  (subjectGroup) => [...subjectGroup.subjects, ...getSubjectGroupSubjectIDs(subjectGroup.subgroups)]
);

/**
 * Map subject pins (GeoJSON) for the main map. Excludes hidden subjects and ropeless-gear
 * subjects (those use the Gear tab / GearLayer instead).
 */
export const selectMapSubjectsFeatureCollection = createSelector(
  [selectMapSubjects, selectSubjectStore, selectHiddenSubjectIDs, selectShowInactiveRadios],
  (mapSubjects, subjectStore, hiddenSubjectIDs, showInactiveRadios) => {
    const hiddenSubjectIDsSet = new Set(hiddenSubjectIDs);

    const features = [];
    mapSubjects.forEach((subjectId) => {
      const subjectRecord = subjectStore[subjectId];
      if (!hiddenSubjectIDsSet.has(subjectId) && subjectRecord && !isGearSubjectSubtype(subjectRecord)) {
        // The subject is not hidden and exists in the subject store. Get the
        // last position of the subject in GeoJSON format.
        const enrichedSubjectWithLastPosition = addPropsToGeoJsonByKey(subjectRecord, 'last_position');
        const lastPositionGeoJson = enrichedSubjectWithLastPosition['last_position'];
        if (lastPositionGeoJson) {
          if (lastPositionGeoJson.type === 'FeatureCollection') {
            // Last position is a FeatureCollection, process each feature.
            lastPositionGeoJson.features.forEach((feature) => {
              if (showInactiveRadios || feature.properties?.radio_state !== 'offline') {
                // The radio can be shown.
                if (subjectIsStatic(feature)) {
                  // Subject is static, add default status value.
                  features.push(addDefaultStatusValue(feature));
                } else {
                  features.push(feature);
                }
              }
            });
          } else {
            // Last position is a single Feature, process it.
            if (showInactiveRadios || lastPositionGeoJson.properties?.radio_state !== 'offline') {
              // The radio can be shown.
              if (subjectIsStatic(lastPositionGeoJson)) {
                // Subject is static, add default status value.
                features.push(addDefaultStatusValue(lastPositionGeoJson));
              } else {
                features.push(lastPositionGeoJson);
              }
            }
          }
        }
      }
    });

    // Return the feature collection of the subject features.
    return featureCollection(features);
  }
);

/**
 * Subject groups with hydrated subject records and subgroup last-position times.
 * Gear / ropeless subjects are omitted from group membership lists (same as map subjects).
 */
export const selectHydratedSubjectGroupsWithLastPositionTime = createSelector(
  [selectSubjectGroups, selectSubjectStore],
  (subjectGroups, subjectStore) => {
    const hydrateSubjectGroupSubjects = (...groups) => groups.map((group) => {
      const { subgroups, subjects } = group;

      const hydratedSubGroups = hydrateSubjectGroupSubjects(...subgroups);
      const hydratedSubjects = subjects
        .map((id) => subjectStore[id])
        .filter((subject) => !!subject && !isGearSubjectSubtype(subject));

      let lastPositionTime;
      hydratedSubGroups.forEach((subGroup) => {
        if (subGroup.lastPositionTime &&
          (!lastPositionTime || new Date(subGroup.lastPositionTime) > new Date(lastPositionTime))) {
          // The last position time of the subgroup is the most recent.
          lastPositionTime = subGroup.lastPositionTime;
        }
      });
      hydratedSubjects.forEach((subject) => {
        const subjectLastPositionTime = subject?.last_position?.properties?.coordinateProperties?.time;
        if (subjectLastPositionTime &&
          (!lastPositionTime || new Date(subjectLastPositionTime) > new Date(lastPositionTime))) {
          // The last position time of the subject is the most recent.
          lastPositionTime = subjectLastPositionTime;
        }
      });

      return {
        ...group,
        subgroups: hydratedSubGroups,
        subjects: hydratedSubjects,
        lastPositionTime,
      };
    });

    return hydrateSubjectGroupSubjects(...subjectGroups);
  }
);

export const allSubjects = createSelector(
  [selectSubjectStore],
  (subjectStore) => Object.values(subjectStore),
);

// Every subject the map can show, since gear draws from the gear list instead.
export const selectNonGearSubjects = createSelector(
  [allSubjects],
  (subjects) => subjects.filter((subject) => !isGearSubjectSubtype(subject))
);

export const getMapSubjectFeatureCollectionWithVirtualPositioning = createSelector(
  [
    selectMapSubjectsFeatureCollection,
    selectSystemConfig,
    selectPatrolsUserPermissions,
    selectTracks,
    selectTimeSliderState,
  ],
  (mapSubjectsFeatureCollection, systemConfig, patrolsUserPermissions, tracks, timeSliderState) => {
    const patrolsEnabled = !!systemConfig?.[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]
      && (patrolsUserPermissions || []).includes(PERMISSIONS.READ);

    const mapSubjectFeatureCollectionWithVirtualPositioning = patrolsEnabled
      ? markSubjectFeaturesWithActivePatrols(mapSubjectsFeatureCollection)
      : mapSubjectsFeatureCollection;

    if (timeSliderState.active) {
      return pinMapSubjectsToVirtualPosition(
        mapSubjectFeatureCollectionWithVirtualPositioning,
        tracks,
        timeSliderState.virtualDate,
      );
    }
    return mapSubjectFeatureCollectionWithVirtualPositioning;
  },
);

export const selectHeatmapSubjectIDSet = createSelector(
  [selectHeatmapSubjectIDs],
  (heatmapSubjectIDs) => new Set(heatmapSubjectIDs)
);

export const selectHiddenSubjectIDSet = createSelector(
  [selectHiddenSubjectIDs],
  (hiddenSubjectIDs) => new Set(hiddenSubjectIDs)
);

export const selectPinnedTrackSubjectIDSet = createSelector(
  [selectSubjectTrackState],
  (subjectTrackState) => new Set(subjectTrackState.pinned)
);

export const selectVisibleTrackSubjectIDSet = createSelector(
  [selectSubjectTrackState],
  (subjectTrackState) => new Set(subjectTrackState.visible)
);

// The subjects the user can see outside every group they can see.
export const selectUngroupedSubjects = createSelector(
  [selectSubjectGroups, selectSubjectStore],
  (subjectGroups, subjectStore) => {
    const groupedSubjectIDs = new Set(getSubjectGroupSubjectIDs(subjectGroups));

    return Object.values(subjectStore)
      .filter((subject) => !groupedSubjectIDs.has(subject.id) && !isGearSubjectSubtype(subject));
  }
);

export const selectSubjectTypeTrees = createSelector(
  [
    selectHydratedSubjectGroupsWithLastPositionTime,
    selectUngroupedSubjects,
    selectSubjectSubtypesByValue,
    selectSubjectListFilter,
    (_, subjectTypes) => subjectTypes,
  ],
  (subjectGroups, ungroupedSubjects, subjectSubtypesByValue, subjectListFilter, subjectTypes) => {
    if (!subjectListFilter.grouped) {
      return EMPTY_SUBJECT_LIST_NODES;
    }

    const nameMatchesText = createNameMatcher(subjectListFilter.text);

    return subjectTypes
      .map((subjectType) => {
        const subjectMatchesType = createSubjectTypeMatcher([subjectType], subjectSubtypesByValue);
        const childGroups = buildSubjectGroupNodes(
          subjectGroups,
          subjectMatchesType,
          nameMatchesText,
          subjectListFilter,
          subjectType.value
        );
        const childSubjects = sortSubjects(
          ungroupedSubjects.filter((subject) => subjectMatchesType(subject)
            && nameMatchesText(calcDisplayNameForSubject(subject))),
          subjectListFilter
        );

        return {
          childGroups,
          childSubjects,
          id: subjectType.value,
          name: subjectType.display,
          subjects: [...childSubjects, ...uniqBy(childGroups.flatMap((childGroup) => childGroup.subjects), 'id')],
        };
      })
      .filter((subjectTypeTree) => subjectTypeTree.subjects.length > 0);
  }
);

// Grouped, it holds what the trees show, so a search naming a group widens it.
export const selectSubjectTypesSubjects = createSelector(
  [
    selectSubjectTypeTrees,
    selectHydratedSubjectGroupsWithLastPositionTime,
    selectUngroupedSubjects,
    selectSubjectSubtypesByValue,
    selectSubjectListFilter,
    (_, subjectTypes) => subjectTypes,
  ],
  (subjectTypeTrees, subjectGroups, ungroupedSubjects, subjectSubtypesByValue, subjectListFilter, subjectTypes) => {
    if (subjectListFilter.grouped) {
      return sortSubjects(subjectTypeTrees.flatMap((subjectTypeTree) => subjectTypeTree.subjects), subjectListFilter);
    }

    const nameMatchesText = createNameMatcher(subjectListFilter.text);
    const subjectMatchesType = createSubjectTypeMatcher(subjectTypes, subjectSubtypesByValue);

    return sortSubjects(
      [...getUniqueSubjectGroupSubjects(...subjectGroups), ...ungroupedSubjects]
        .filter((subject) => subjectMatchesType(subject) && nameMatchesText(calcDisplayNameForSubject(subject))),
      subjectListFilter
    );
  }
);

export const selectSubjectGroup = createSelector(
  [selectHydratedSubjectGroupsWithLastPositionTime, (_, subjectGroupId) => subjectGroupId],
  (subjectGroups, subjectGroupId) => findSubjectGroup(subjectGroups, subjectGroupId)
);

// Ungrouping or searching the group's page lists any subject at any depth.
export const selectSubjectGroupSubjectSubtypeValues = createSelector(
  [selectSubjectGroup, selectSubjectSubtypesByValue],
  (subjectGroup, subjectSubtypesByValue) => subjectGroup
    ? [...new Set(getUniqueSubjectGroupSubjects(subjectGroup).map((subject) => subject.subject_subtype))]
      .filter((subjectSubtypeValue) => subjectSubtypesByValue.has(subjectSubtypeValue))
    : EMPTY_SUBJECT_SUBTYPE_VALUES
);

export const selectSubjectGroupTables = createSelector(
  [selectSubjectGroup, selectSubjectSubtypesByValue, selectSubjectListFilter],
  (subjectGroup, subjectSubtypesByValue, subjectListFilter) => {
    if (!subjectGroup) {
      return EMPTY_SUBJECT_LIST_NODES;
    }

    const nameMatchesSearch = createNameMatcher(subjectListFilter.text);
    // As in the tab, a search naming the group lists everything under it.
    const nameMatchesText = nameMatchesSearch(subjectGroup.name) ? matchEverything : nameMatchesSearch;
    const subjectMatchesSubtype = createSubjectSubtypeMatcher(subjectSubtypesByValue);
    const childGroups = buildSubjectGroupNodes(
      subjectGroup.subgroups,
      subjectMatchesSubtype,
      matchEverything,
      subjectListFilter,
      subjectGroup.id
    );

    // A search matches only what the page lists by name: the group's own
    // subjects and the groups right under it.
    if (subjectListFilter.grouped) {
      const childSubjects = sortSubjects(
        subjectGroup.subjects.filter((subject) => subjectMatchesSubtype(subject)
          && nameMatchesText(calcDisplayNameForSubject(subject))),
        subjectListFilter
      );

      return [
        {
          childGroups: EMPTY_SUBJECT_LIST_NODES,
          childSubjects,
          id: subjectGroup.id,
          name: subjectGroup.name,
          subjectGroupId: subjectGroup.id,
          subjects: childSubjects,
        },
        ...childGroups.filter((childGroup) => nameMatchesText(childGroup.name)),
      ].filter((subjectGroupTable) => subjectGroupTable.subjects.length > 0);
    }

    const subjects = sortSubjects(
      uniqBy([...subjectGroup.subjects, ...childGroups.flatMap((childGroup) => childGroup.subjects)], 'id')
        .filter((subject) => subjectMatchesSubtype(subject) && nameMatchesText(calcDisplayNameForSubject(subject))),
      subjectListFilter
    );

    return subjects.length
      ? [{
        childGroups: EMPTY_SUBJECT_LIST_NODES,
        childSubjects: subjects,
        id: subjectGroup.id,
        name: null,
        subjectGroupId: subjectGroup.id,
        subjects,
      }]
      : EMPTY_SUBJECT_LIST_NODES;
  }
);

export const selectIsSubjectGroupListLoading = createSelector(
  [selectSubjectGroupsStatus],
  (subjectGroupsStatus) => !subjectGroupsStatus.isLoaded
);
