import {
  MAP_LAYER_SORT_VALUES,
  PERMISSION_KEYS,
  PERMISSIONS,
  SORT_DIRECTION,
  SYSTEM_CONFIG_FLAGS,
} from '../../constants';
import { subjectStore } from '../../__test-helpers/fixtures/subjects';

import {
  allSubjects,
  getMapSubjectFeatureCollectionWithVirtualPositioning,
  selectHeatmapSubjectIDSet,
  selectHiddenSubjectIDSet,
  selectHydratedSubjectGroupsWithLastPositionTime,
  selectIsSubjectGroupListLoading,
  selectMapSubjectsFeatureCollection,
  selectNonGearSubjects,
  selectPinnedTrackSubjectIDSet,
  selectSubjectGroup,
  selectSubjectGroupSubjectSubtypeValues,
  selectSubjectGroupTables,
  selectSubjectTypesSubjects,
  selectSubjectTypeTrees,
  selectUngroupedSubjects,
  selectVisibleTrackSubjectIDSet,
} from './';

jest.mock('../../utils/subjects', () => ({
  ...jest.requireActual('../../utils/subjects'),
  markSubjectFeaturesWithActivePatrols: jest.fn((mapSubjects) => ({
    ...mapSubjects,
    features: mapSubjects.features.map((feature) => ({
      ...feature,
      properties: {
        ...feature.properties,
        ticker: 'P',
      },
    })),
  })),
  pinMapSubjectsToVirtualPosition: jest.fn((mapSubjects) => mapSubjects),
}));

describe('Selectors - Subjects', () => {
  let state;
  beforeEach(() => {
    state = {
      data: {
        mapLayerFilter: {
          hiddenSubjectIDs: [],
        },
        mapSubjects: {
          subjects: [],
        },
        selectedUserProfile: {},
        subjectGroups: [],
        subjectStore: {},
        tracks: {},
        user: {
          permissions: {},
        },
      },
      view: {
        showInactiveRadios: false,
        systemConfig: {},
        timeSliderState: {
          active: false,
          virtualDate: null,
        },
      },
    };
  });

  describe('selectMapSubjectsFeatureCollection', () => {
    test('returns an empty feature collection when there are no map subjects', () => {
      expect(selectMapSubjectsFeatureCollection(state)).toEqual({
        type: 'FeatureCollection',
        features: [],
      });
    });

    test('returns a feature collection with subjects that are not hidden and exist in the store', () => {
      state.data.mapSubjects.subjects = ['0f36c930-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = subjectStore;

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.type).toBe('FeatureCollection');
      expect(result.features).toHaveLength(1);
      expect(result.features[0].properties.id).toBe('0f36c930-bb2e-416e-a943-ef610eb1e04e');
    });

    test('excludes hidden subjects from the feature collection', () => {
      state.data.mapSubjects.subjects = [
        '0f36c930-bb2e-416e-a943-ef610eb1e04e',
        '666420-bb2e-416e-a943-ef610eb1e04e',
      ];
      state.data.mapLayerFilter.hiddenSubjectIDs = ['0f36c930-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = subjectStore;

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.features).toHaveLength(0);
    });

    test('excludes subjects that do not exist in the subject store', () => {
      state.data.mapSubjects.subjects = ['non-existent-id'];
      state.data.subjectStore = subjectStore;

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.features).toHaveLength(0);
    });

    test('excludes offline radios when showInactiveRadios is false', () => {
      state.data.mapSubjects.subjects = ['0f36c930-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = {
        '0f36c930-bb2e-416e-a943-ef610eb1e04e': {
          ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
          last_position: {
            ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position,
            properties: {
              ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position.properties,
              radio_state: 'offline',
            },
          },
        },
      };
      state.view.showInactiveRadios = false;

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.features).toHaveLength(0);
    });

    test('includes offline radios when showInactiveRadios is true', () => {
      state.data.mapSubjects.subjects = ['0f36c930-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = {
        '0f36c930-bb2e-416e-a943-ef610eb1e04e': {
          ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
          last_position: {
            ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position,
            properties: {
              ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position.properties,
              radio_state: 'offline',
            },
          },
        },
      };
      state.view.showInactiveRadios = true;

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.features).toHaveLength(1);
    });

    test('handles subjects with FeatureCollection last_position', () => {
      state.data.mapSubjects.subjects = ['0f36c930-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = {
        '0f36c930-bb2e-416e-a943-ef610eb1e04e': {
          ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
          last_position: {
            type: 'FeatureCollection',
            features: [
              subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position,
            ],
          },
        },
      };

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.features).toHaveLength(1);
    });

    test('excludes subjects without last_position', () => {
      state.data.mapSubjects.subjects = ['666420-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = subjectStore;

      const result = selectMapSubjectsFeatureCollection(state);
      expect(result.features).toHaveLength(0);
    });
  });

  describe('selectHydratedSubjectGroupsWithLastPositionTime', () => {
    test('returns an empty array when there are no subject groups', () => {
      expect(selectHydratedSubjectGroupsWithLastPositionTime(state)).toEqual([]);
    });

    test('hydrates subject groups with subjects from the store', () => {
      state.data.subjectGroups = [
        {
          id: 'group1',
          name: 'Group 1',
          subgroups: [],
          subjects: ['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
        },
      ];
      state.data.subjectStore = subjectStore;

      const result = selectHydratedSubjectGroupsWithLastPositionTime(state);
      expect(result).toHaveLength(1);
      expect(result[0].subjects).toHaveLength(1);
      expect(result[0].subjects[0].id).toBe('0f36c930-bb2e-416e-a943-ef610eb1e04e');
    });

    test('calculates last position time from subjects', () => {
      state.data.subjectGroups = [
        {
          id: 'group1',
          name: 'Group 1',
          subgroups: [],
          subjects: ['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
        },
      ];
      state.data.subjectStore = subjectStore;

      const result = selectHydratedSubjectGroupsWithLastPositionTime(state);
      expect(result[0].lastPositionTime).toBe('2020-10-04T11:24:41+00:00');
    });

    test('calculates last position time from nested subgroups', () => {
      const laterDate = '2020-10-05T11:24:41+00:00';

      state.data.subjectGroups = [
        {
          id: 'group1',
          name: 'Group 1',
          subgroups: [
            {
              id: 'subgroup1',
              name: 'Subgroup 1',
              subgroups: [],
              subjects: ['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
            },
          ],
          subjects: [],
        },
      ];
      state.data.subjectStore = {
        '0f36c930-bb2e-416e-a943-ef610eb1e04e': {
          ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'],
          last_position: {
            ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position,
            properties: {
              ...subjectStore['0f36c930-bb2e-416e-a943-ef610eb1e04e'].last_position.properties,
              coordinateProperties: {
                time: laterDate,
              },
            },
          },
        },
      };

      const result = selectHydratedSubjectGroupsWithLastPositionTime(state);
      expect(result[0].lastPositionTime).toBe(laterDate);
      expect(result[0].subgroups[0].lastPositionTime).toBe(laterDate);
    });

    test('filters out subjects that do not exist in the store', () => {
      state.data.subjectGroups = [
        {
          id: 'group1',
          name: 'Group 1',
          subgroups: [],
          subjects: ['non-existent-id', '0f36c930-bb2e-416e-a943-ef610eb1e04e'],
        },
      ];
      state.data.subjectStore = subjectStore;

      const result = selectHydratedSubjectGroupsWithLastPositionTime(state);
      expect(result[0].subjects).toHaveLength(1);
      expect(result[0].subjects[0].id).toBe('0f36c930-bb2e-416e-a943-ef610eb1e04e');
    });

    test('handles groups without last position time', () => {
      state.data.subjectGroups = [
        {
          id: 'group1',
          name: 'Group 1',
          subgroups: [],
          subjects: ['666420-bb2e-416e-a943-ef610eb1e04e'],
        },
      ];
      state.data.subjectStore = subjectStore;

      const result = selectHydratedSubjectGroupsWithLastPositionTime(state);
      expect(result[0].lastPositionTime).toBeUndefined();
    });
  });

  describe('allSubjects', () => {
    test('returns an empty array when the subject store is empty', () => {
      expect(allSubjects(state)).toEqual([]);
    });

    test('returns all subjects from the subject store', () => {
      state.data.subjectStore = subjectStore;

      const result = allSubjects(state);
      expect(result).toHaveLength(2);
      expect(result.map((s) => s.id)).toContain('0f36c930-bb2e-416e-a943-ef610eb1e04e');
      expect(result.map((s) => s.id)).toContain('666420-bb2e-416e-a943-ef610eb1e04e');
    });
  });

  describe('selectNonGearSubjects', () => {
    test('leaves the gear subjects out of the subject store', () => {
      state.data.subjectStore = {
        gearset: { id: 'gearset', subject_subtype: 'ropeless_buoy_gearset' },
        ranger: { id: 'ranger', subject_subtype: 'ranger' },
      };

      expect(selectNonGearSubjects(state).map((subject) => subject.id)).toEqual(['ranger']);
    });
  });

  describe('getMapSubjectFeatureCollectionWithVirtualPositioning', () => {
    beforeEach(() => {
      state.data.mapSubjects.subjects = ['0f36c930-bb2e-416e-a943-ef610eb1e04e'];
      state.data.subjectStore = subjectStore;
    });

    test('returns the map subjects feature collection when patrols are not enabled', () => {
      state.view.systemConfig = {};

      const result = getMapSubjectFeatureCollectionWithVirtualPositioning(state);
      expect(result.type).toBe('FeatureCollection');
      expect(result.features).toHaveLength(1);
    });

    test('marks subjects with active patrols when patrols are enabled and user has read permission', () => {
      const { markSubjectFeaturesWithActivePatrols } = require('../../utils/subjects');
      state.view.systemConfig = {
        [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      };
      state.data.user.permissions = {
        [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.READ],
      };

      getMapSubjectFeatureCollectionWithVirtualPositioning(state);
      expect(markSubjectFeaturesWithActivePatrols).toHaveBeenCalled();
    });

    test('does not mark subjects with active patrols when user lacks read permission', () => {
      const { markSubjectFeaturesWithActivePatrols } = require('../../utils/subjects');
      state.view.systemConfig = {
        [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      };
      state.data.user.permissions = {
        [PERMISSION_KEYS.PATROLS]: [],
      };

      getMapSubjectFeatureCollectionWithVirtualPositioning(state);
      expect(markSubjectFeaturesWithActivePatrols).not.toHaveBeenCalled();
    });

    test('uses selected user profile permissions when available', () => {
      const { markSubjectFeaturesWithActivePatrols } = require('../../utils/subjects');
      state.view.systemConfig = {
        [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      };
      state.data.user.permissions = {
        [PERMISSION_KEYS.PATROLS]: [],
      };
      state.data.selectedUserProfile = {
        id: 'profile-id',
        permissions: {
          [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.READ],
        },
      };

      getMapSubjectFeatureCollectionWithVirtualPositioning(state);
      expect(markSubjectFeaturesWithActivePatrols).toHaveBeenCalled();
    });

    test('pins subjects to virtual position when time slider is active', () => {
      const { pinMapSubjectsToVirtualPosition } = require('../../utils/subjects');
      state.view.timeSliderState = {
        active: true,
        virtualDate: '2020-10-05T00:00:00.000Z',
      };
      state.data.tracks = {
        '0f36c930-bb2e-416e-a943-ef610eb1e04e': {
          track: {
            features: [
              {
                geometry: {
                  coordinates: [[-122.38420717, 47.52167737]],
                },
                properties: {
                  coordinateProperties: {
                    times: ['2020-10-04T11:24:41+00:00'],
                  },
                },
              },
            ],
          },
        },
      };

      getMapSubjectFeatureCollectionWithVirtualPositioning(state);
      expect(pinMapSubjectsToVirtualPosition).toHaveBeenCalled();
    });

    test('does not pin subjects to virtual position when time slider is inactive', () => {
      const { pinMapSubjectsToVirtualPosition } = require('../../utils/subjects');
      state.view.timeSliderState = {
        active: false,
        virtualDate: null,
      };

      getMapSubjectFeatureCollectionWithVirtualPositioning(state);
      expect(pinMapSubjectsToVirtualPosition).not.toHaveBeenCalled();
    });
  });

  describe('subject list selectors', () => {
    const makeSubject = (id, name, subjectSubtype, lastUpdateTime, subjectType = 'person') => ({
      id,
      last_position: lastUpdateTime ? { properties: { coordinateProperties: { time: lastUpdateTime } } } : null,
      name,
      subject_subtype: subjectSubtype,
      subject_type: subjectType,
    });

    const driver = makeSubject('driver', 'Driver 1', 'driver', '2024-01-04T00:00:00Z');
    const elephant = makeSubject('elephant', 'Elephant', 'elephant', '2024-01-01T00:00:00Z', 'wildlife');
    const ranger1 = makeSubject('ranger-1', 'Ranger 1', 'ranger', null);
    const ranger2 = makeSubject('ranger-2', 'Ranger 2', 'ranger', '2024-01-03T00:00:00Z');
    const ranger10 = makeSubject('ranger-10', 'Ranger 10', 'ranger', '2024-01-02T00:00:00Z');
    const disabledSubtypeSubject = makeSubject('disabled', 'Disabled Subtype', 'disabled', '2023-12-01T00:00:00Z');

    const personSubjectType = {
      display: 'Person',
      subtypes: [
        { display: 'Ranger', subject_type: 'person', value: 'ranger' },
        { display: 'Driver', subject_type: 'person', value: 'driver' },
      ],
      value: 'person',
    };
    const vehicleSubjectType = {
      display: 'Vehicle',
      subtypes: [{ display: 'Truck', subject_type: 'vehicle', value: 'truck' }],
      value: 'vehicle',
    };
    const wildlifeSubjectType = {
      display: 'Wildlife',
      subtypes: [{ display: 'Elephant', subject_type: 'wildlife', value: 'elephant' }],
      value: 'wildlife',
    };

    const northSubjectGroup = { id: 'north', name: 'North', subgroups: [], subjects: ['ranger-2'] };
    const rangersSubjectGroup = {
      id: 'rangers',
      name: 'Rangers',
      subgroups: [{ id: 'south', name: 'South', subgroups: [], subjects: ['driver'] }, northSubjectGroup],
      subjects: ['ranger-10', 'ranger-1'],
    };

    const getNames = (items) => items.map((item) => item.name);

    beforeEach(() => {
      state.data.subjectGroups = [
        { id: 'wildlife', name: 'Wildlife', subgroups: [], subjects: ['elephant', 'disabled'] },
        rangersSubjectGroup,
        { id: 'patrol-teams', name: 'Patrol Teams', subgroups: [northSubjectGroup], subjects: [] },
      ];
      state.data.subjectStore = {
        driver,
        elephant,
        'ranger-1': ranger1,
        'ranger-10': ranger10,
        'ranger-2': ranger2,
        disabled: disabledSubtypeSubject,
      };
      state.data.subjectTypes = { error: null, isLoaded: true, types: [personSubjectType, wildlifeSubjectType] };
      state.view.heatmapSubjectIDs = ['ranger-1'];
      state.view.subjectListFilter = {
        grouped: true,
        sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
        sortDirection: SORT_DIRECTION.down,
        text: '',
      };
      state.view.subjectTrackState = { pinned: ['ranger-2'], visible: ['ranger-10'] };
      state.data.mapLayerFilter.hiddenSubjectIDs = ['elephant'];
    });

    describe('subject id sets', () => {
      test('give the subjects in the heatmap, hidden, and with a pinned or visible track', () => {
        expect(selectHeatmapSubjectIDSet(state)).toEqual(new Set(['ranger-1']));
        expect(selectHiddenSubjectIDSet(state)).toEqual(new Set(['elephant']));
        expect(selectPinnedTrackSubjectIDSet(state)).toEqual(new Set(['ranger-2']));
        expect(selectVisibleTrackSubjectIDSet(state)).toEqual(new Set(['ranger-10']));
      });

      test('keep the same set while the ids they come from stay the same', () => {
        expect(selectHiddenSubjectIDSet(state)).toBe(selectHiddenSubjectIDSet({ ...state }));
      });
    });

    describe('selectUngroupedSubjects', () => {
      test('gives the subjects in no group, leaving out gear', () => {
        const ungroupedRanger = makeSubject('ungrouped-ranger', 'Ungrouped Ranger', 'ranger', null);
        state.data.subjectStore = {
          ...state.data.subjectStore,
          buoy: makeSubject('buoy', 'Buoy', 'ropeless_buoy_gearset', null, 'stationary-object'),
          'ungrouped-ranger': ungroupedRanger,
        };

        expect(selectUngroupedSubjects(state)).toEqual([ungroupedRanger]);
      });

      test('counts a subject in a nested group as grouped', () => {
        expect(selectUngroupedSubjects(state)).toEqual([]);
      });
    });

    describe('selectSubjectTypesSubjects', () => {
      test('lists the subjects of the types as one sorted list, leaving subjects never updated last', () => {
        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType]))).toEqual([
          'Driver 1',
          'Ranger 2',
          'Ranger 10',
          'Ranger 1',
        ]);
      });

      test('sorts the subjects of several types together by name, in reverse when the sort direction is up', () => {
        state.view.subjectListFilter.sortBy = MAP_LAYER_SORT_VALUES.ALPHABETICAL;
        state.view.subjectListFilter.sortDirection = SORT_DIRECTION.up;

        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType, wildlifeSubjectType]))).toEqual([
          'Ranger 10',
          'Ranger 2',
          'Ranger 1',
          'Elephant',
          'Driver 1',
        ]);
      });

      test('lists only the subjects whose name contains the search text, ignoring case and spaces around it', () => {
        state.view.subjectListFilter.text = '  RANGER 1 ';

        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType]))).toEqual(['Ranger 10', 'Ranger 1']);
      });

      test('ignores accents in the names and in the search text', () => {
        state.data.subjectStore['ranger-1'] = { ...ranger1, name: 'Rángér 1' };
        state.view.subjectListFilter.text = 'ranger 1';

        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType]))).toEqual(['Ranger 10', 'Rángér 1']);

        state.view.subjectListFilter = { ...state.view.subjectListFilter, text: 'rángèr 10' };

        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType]))).toEqual(['Ranger 10']);
      });

      test('lists every subject under a group whose name contains the search text', () => {
        state.view.subjectListFilter.text = 'south';

        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType]))).toEqual(['Driver 1']);
      });

      test('matches only the names of the subjects when the list is not grouped', () => {
        state.view.subjectListFilter.grouped = false;
        state.view.subjectListFilter.text = 'south';

        expect(selectSubjectTypesSubjects(state, [personSubjectType])).toEqual([]);
      });

      test('lists the subjects in no group too', () => {
        state.data.subjectStore.ungrouped = makeSubject('ungrouped', 'Ungrouped', 'ranger', '2024-01-05T00:00:00Z');

        expect(getNames(selectSubjectTypesSubjects(state, [personSubjectType]))[0]).toBe('Ungrouped');
      });
    });

    describe('selectSubjectTypeTrees', () => {
      test('nests the subject groups holding subjects of a type, each list of groups by name', () => {
        const [personTree] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(personTree).toEqual(expect.objectContaining({ childSubjects: [], id: 'person', name: 'Person' }));
        expect(personTree.subjects).toHaveLength(4);
        expect(getNames(personTree.childGroups)).toEqual(['Patrol Teams', 'Rangers']);
        expect(personTree.childGroups[1]).toEqual(expect.objectContaining({
          id: 'person/rangers',
          subjectGroupId: 'rangers',
        }));
        expect(getNames(personTree.childGroups[1].childGroups)).toEqual(['North', 'South']);
        expect(getNames(personTree.childGroups[1].childSubjects)).toEqual(['Ranger 10', 'Ranger 1']);
        expect(getNames(personTree.childGroups[1].subjects)).toEqual(['Ranger 10', 'Ranger 1', 'Ranger 2', 'Driver 1']);
      });

      test('shows a group nested in several groups under each, identifying each row by its path', () => {
        const [personTree] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(personTree.childGroups[0].childGroups[0]).toEqual(expect.objectContaining({
          id: 'person/patrol-teams/north',
          subjectGroupId: 'north',
        }));
        expect(personTree.childGroups[1].childGroups[0]).toEqual(expect.objectContaining({
          id: 'person/rangers/north',
          subjectGroupId: 'north',
        }));
      });

      test('leaves out the subjects whose subtype DAS does not list, as it or its type is disabled', () => {
        const subjectTypeTrees = selectSubjectTypeTrees(state, [personSubjectType, wildlifeSubjectType]);

        expect(subjectTypeTrees.flatMap((subjectTypeTree) => subjectTypeTree.subjects))
          .not.toContain(disabledSubtypeSubject);
      });

      test('leaves out the subject types and groups with no subjects to list', () => {
        const trees = selectSubjectTypeTrees(state, [vehicleSubjectType, wildlifeSubjectType]);

        expect(getNames(trees)).toEqual(['Wildlife']);
        expect(getNames(trees[0].childGroups)).toEqual(['Wildlife']);
        expect(trees[0].childGroups[0].childSubjects).toEqual([elephant]);
      });

      test('sorts only the subjects, leaving the groups by name', () => {
        state.view.subjectListFilter.sortBy = MAP_LAYER_SORT_VALUES.ALPHABETICAL;
        state.view.subjectListFilter.sortDirection = SORT_DIRECTION.up;

        const [personTree] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(getNames(personTree.childGroups)).toEqual(['Patrol Teams', 'Rangers']);
        expect(getNames(personTree.childGroups[1].childGroups)).toEqual(['North', 'South']);
        expect(getNames(personTree.childGroups[1].childSubjects)).toEqual(['Ranger 10', 'Ranger 1']);

        state.view.subjectListFilter = { ...state.view.subjectListFilter, sortDirection: SORT_DIRECTION.down };

        expect(getNames(selectSubjectTypeTrees(state, [personSubjectType])[0].childGroups[1].childSubjects))
          .toEqual(['Ranger 1', 'Ranger 10']);
      });

      test('lists only the subjects whose name contains the search text', () => {
        state.view.subjectListFilter.text = 'ranger 1';

        const [personTree] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(getNames(personTree.childGroups)).toEqual(['Rangers']);
        expect(personTree.childGroups[0].childGroups).toEqual([]);
        expect(getNames(personTree.subjects)).toEqual(['Ranger 10', 'Ranger 1']);
      });

      test('lists everything of the type under a group whose name contains the search text, at any depth', () => {
        state.view.subjectListFilter.text = 'patrol';

        const [personTree] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(getNames(personTree.childGroups)).toEqual(['Patrol Teams']);
        expect(getNames(personTree.childGroups[0].childGroups)).toEqual(['North']);
        expect(getNames(personTree.subjects)).toEqual(['Ranger 2']);

        state.view.subjectListFilter = { ...state.view.subjectListFilter, text: 'south' };

        const [personTreeOfSouth] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(getNames(personTreeOfSouth.childGroups)).toEqual(['Rangers']);
        expect(getNames(personTreeOfSouth.childGroups[0].childGroups)).toEqual(['South']);
        expect(personTreeOfSouth.childGroups[0].childSubjects).toEqual([]);
        expect(getNames(personTreeOfSouth.subjects)).toEqual(['Driver 1']);
      });

      test('leaves out the subjects of other types under a group whose name contains the search text', () => {
        state.data.subjectGroups = [{ id: 'wildlife', name: 'Wildlife', subgroups: [], subjects: ['elephant', 'ranger-1'] }];
        state.view.subjectListFilter.text = 'wildlife';

        expect(selectSubjectTypeTrees(state, [personSubjectType])[0].childGroups).toEqual([
          expect.objectContaining({ name: 'Wildlife', subjects: [ranger1] }),
        ]);
      });

      test('lists the subjects in no group beside the groups of their type, sorted', () => {
        state.data.subjectStore = {
          ...state.data.subjectStore,
          'ungrouped-elephant': makeSubject('ungrouped-elephant', 'Lone Elephant', 'elephant', null, 'wildlife'),
          'ungrouped-ranger-a': makeSubject('ungrouped-ranger-a', 'Lone Ranger A', 'ranger', '2024-01-05T00:00:00Z'),
          'ungrouped-ranger-b': makeSubject('ungrouped-ranger-b', 'Lone Ranger B', 'ranger', '2024-01-06T00:00:00Z'),
        };

        const [personTree] = selectSubjectTypeTrees(state, [personSubjectType]);

        expect(getNames(personTree.childGroups)).toEqual(['Patrol Teams', 'Rangers']);
        expect(getNames(personTree.childSubjects)).toEqual(['Lone Ranger B', 'Lone Ranger A']);
        expect(personTree.subjects).toHaveLength(6);
      });

      test('keeps a subject type whose subjects are all in no group', () => {
        const truck = makeSubject('truck', 'Truck', 'truck', null, 'vehicle');
        state.data.subjectStore.truck = truck;
        state.data.subjectTypes.types = [...state.data.subjectTypes.types, vehicleSubjectType];

        const [vehicleTree] = selectSubjectTypeTrees(state, [vehicleSubjectType]);

        expect(vehicleTree).toEqual(expect.objectContaining({ childGroups: [], childSubjects: [truck], name: 'Vehicle' }));
      });

      test('gives no trees when the list is not grouped', () => {
        state.view.subjectListFilter.grouped = false;

        expect(selectSubjectTypeTrees(state, [personSubjectType])).toEqual([]);
      });
    });

    describe('selectSubjectGroup', () => {
      test('finds a subject group nested at any depth, with its subjects', () => {
        expect(selectSubjectGroup(state, 'south')).toEqual({
          id: 'south',
          lastPositionTime: '2024-01-04T00:00:00Z',
          name: 'South',
          subgroups: [],
          subjects: [driver],
        });
      });

      test('finds no subject group the user cannot see', () => {
        expect(selectSubjectGroup(state, 'hidden')).toBeNull();
      });
    });

    describe('selectSubjectGroupSubjectSubtypeValues', () => {
      test('gives the subtype of every subject under the group, at any depth, once', () => {
        expect(selectSubjectGroupSubjectSubtypeValues(state, 'rangers')).toEqual(['ranger', 'driver']);
      });

      test('leaves out the subtypes DAS does not list, as they or their types are disabled', () => {
        expect(selectSubjectGroupSubjectSubtypeValues(state, 'wildlife')).toEqual(['elephant']);
      });

      test('gives no subtypes for a subject group the user cannot see', () => {
        expect(selectSubjectGroupSubjectSubtypeValues(state, 'hidden')).toEqual([]);
      });
    });

    describe('selectSubjectGroupTables', () => {
      test('gives a table for the subjects of the group and one for each group right under it, by name', () => {
        const subjectGroupTables = selectSubjectGroupTables(state, 'rangers');

        expect(subjectGroupTables.map((subjectGroupTable) => subjectGroupTable.id))
          .toEqual(['rangers', 'rangers/north', 'rangers/south']);
        expect(getNames(subjectGroupTables)).toEqual(['Rangers', 'North', 'South']);
        expect(getNames(subjectGroupTables[0].childSubjects)).toEqual(['Ranger 10', 'Ranger 1']);
        expect(getNames(subjectGroupTables[2].childSubjects)).toEqual(['Driver 1']);
      });

      test('lists the groups a table holds after its subjects, without a table of their own', () => {
        state.data.subjectGroups = [{
          id: 'teams',
          name: 'Teams',
          subgroups: [rangersSubjectGroup, northSubjectGroup],
          subjects: [],
        }];

        const subjectGroupTables = selectSubjectGroupTables(state, 'teams');

        expect(getNames(subjectGroupTables)).toEqual(['North', 'Rangers']);
        expect(getNames(subjectGroupTables[1].childSubjects)).toEqual(['Ranger 10', 'Ranger 1']);
        expect(getNames(subjectGroupTables[1].childGroups)).toEqual(['North', 'South']);
        expect(subjectGroupTables[1].childGroups[0]).toEqual(expect.objectContaining({
          subjectGroupId: 'north',
          subjects: [ranger2],
        }));
        expect(subjectGroupTables[1].subjects).toHaveLength(4);
      });

      test('matches the search against the subjects of the group', () => {
        state.view.subjectListFilter.text = 'ranger 1';

        const subjectGroupTables = selectSubjectGroupTables(state, 'rangers');

        expect(getNames(subjectGroupTables)).toEqual(['Rangers']);
        expect(getNames(subjectGroupTables[0].childSubjects)).toEqual(['Ranger 10', 'Ranger 1']);
      });

      test('does not match the search against the subjects of the groups under the group', () => {
        state.view.subjectListFilter.text = 'driver';

        expect(selectSubjectGroupTables(state, 'rangers')).toEqual([]);
      });

      test('shows the whole table of a group right under it whose name contains the search text', () => {
        state.view.subjectListFilter.text = 'south';

        const subjectGroupTables = selectSubjectGroupTables(state, 'rangers');

        expect(getNames(subjectGroupTables)).toEqual(['South']);
        expect(getNames(subjectGroupTables[0].childSubjects)).toEqual(['Driver 1']);
      });

      test('lists everything under the group when its own name contains the search text', () => {
        const unfilteredSubjectGroupTables = selectSubjectGroupTables(state, 'rangers');
        state.view.subjectListFilter = { ...state.view.subjectListFilter, text: 'rangers' };

        expect(selectSubjectGroupTables(state, 'rangers')).toEqual(unfilteredSubjectGroupTables);
      });

      test('gives one unnamed table of every subject under the group when the list is not grouped', () => {
        state.view.subjectListFilter.grouped = false;

        expect(selectSubjectGroupTables(state, 'rangers')).toEqual([{
          childGroups: [],
          childSubjects: [driver, ranger2, ranger10, ranger1],
          id: 'rangers',
          name: null,
          subjectGroupId: 'rangers',
          subjects: [driver, ranger2, ranger10, ranger1],
        }]);
      });

      test('matches the name of every subject under the group when the list is not grouped', () => {
        state.view.subjectListFilter.grouped = false;
        state.view.subjectListFilter.text = 'driver';

        expect(getNames(selectSubjectGroupTables(state, 'rangers')[0].subjects)).toEqual(['Driver 1']);
      });

      test('gives no tables when no subject of the group matches the search', () => {
        state.view.subjectListFilter.text = 'elephant';

        expect(selectSubjectGroupTables(state, 'rangers')).toEqual([]);
      });

      test('leaves out the subjects whose subtype DAS does not list, as it or its type is disabled', () => {
        expect(selectSubjectGroupTables(state, 'wildlife')[0].childSubjects).toEqual([elephant]);
      });

      test('leaves out the subjects whose subtype DAS does not list when the list is not grouped', () => {
        state.view.subjectListFilter.grouped = false;

        expect(selectSubjectGroupTables(state, 'wildlife')[0].subjects).toEqual([elephant]);
      });

      test('gives no tables for a subject group the user cannot see', () => {
        expect(selectSubjectGroupTables(state, 'hidden')).toEqual([]);
      });
    });
  });

  describe('selectIsSubjectGroupListLoading', () => {
    test('is true until the subject groups request settles', () => {
      expect(selectIsSubjectGroupListLoading({ data: { subjectGroupsStatus: { error: null, isLoaded: false } } }))
        .toBe(true);
    });

    test('is false once the subject groups load', () => {
      expect(selectIsSubjectGroupListLoading({ data: { subjectGroupsStatus: { error: null, isLoaded: true } } }))
        .toBe(false);
    });

    test('is false once the subject groups request fails', () => {
      expect(selectIsSubjectGroupListLoading({
        data: { subjectGroupsStatus: { error: new Error('Network Error'), isLoaded: true } },
      })).toBe(false);
    });
  });
});
