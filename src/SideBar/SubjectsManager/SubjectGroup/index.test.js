import { Provider } from 'react-redux';
import { Route, Routes, useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { fetchSubjectSubtypeSchema } from '../../../ducks/subject-subtype-schemas';
import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../../constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen, within } from '../../../test-utils';
import { TrackerContext } from '../../../utils/analytics';

import SubjectGroup from './';

jest.mock('../../../ducks/subject-subtype-schemas', () => ({
  ...jest.requireActual('../../../ducks/subject-subtype-schemas'),
  fetchSubjectSubtypeSchema: jest.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="subjectGroup-location">{`${location.pathname}${location.search}`}</p>;
};

const RANGER_SCHEMA = {
  json: {
    properties: { call_sign: { deprecated: false, title: 'Call Sign', type: 'string' } },
    required: [],
    type: 'object',
  },
  ui: {
    fields: { call_sign: { inputType: 'SHORT_TEXT', isFeatured: true, parent: 'details', type: 'TEXT' } },
    headers: {},
    order: ['details'],
    sections: {
      details: {
        columns: 1,
        conditions: [],
        isActive: true,
        label: '',
        leftColumn: [{ name: 'call_sign', type: 'field' }],
        rightColumn: [],
      },
    },
  },
};

const makeSubject = (id, subjectSubtype, subjectType) => ({
  id,
  name: id,
  subject_subtype: subjectSubtype,
  subject_type: subjectType,
});

describe('SideBar - SubjectsManager - SubjectGroup', () => {
  let state;

  beforeEach(() => {
    fetchSubjectSubtypeSchema.mockImplementation(() => () => {});

    state = {
      data: {
        mapLayerFilter: { hiddenSubjectIDs: [] },
        subjectGroups: [
          {
            id: 'rangers',
            name: 'Rangers',
            subgroups: [{
              id: 'north',
              name: 'North',
              subgroups: [{ id: 'convoy', name: 'Convoy', subgroups: [], subjects: ['Jeep 1'] }],
              subjects: ['Ranger 2', 'Truck 1'],
            }],
            subjects: ['Ranger 1'],
          },
          { id: 'empty', name: 'Empty', subgroups: [], subjects: [] },
        ],
        subjectGroupsStatus: { error: null, isLoaded: true },
        subjectStore: {
          'Jeep 1': makeSubject('Jeep 1', 'jeep', 'vehicle'),
          'Ranger 1': makeSubject('Ranger 1', 'ranger', 'person'),
          'Ranger 2': makeSubject('Ranger 2', 'ranger', 'person'),
          'Truck 1': makeSubject('Truck 1', 'truck', 'vehicle'),
        },
        subjectSubtypeSchemas: {
          jeep: { isLoading: false, schema: RANGER_SCHEMA },
          ranger: { isLoading: false, schema: RANGER_SCHEMA },
          truck: { error: new Error('Network error'), isLoading: false },
        },
        subjectTypes: {
          error: null,
          isLoaded: true,
          types: [
            {
              display: 'Person',
              subtypes: [{ display: 'Ranger', subject_type: 'person', value: 'ranger' }],
              value: 'person',
            },
            {
              display: 'Vehicle',
              subtypes: [
                { display: 'Jeep', subject_type: 'vehicle', value: 'jeep' },
                { display: 'Truck', subject_type: 'vehicle', value: 'truck' },
              ],
              value: 'vehicle',
            },
          ],
        },
      },
      view: {
        coordinateReferenceSystems: { storedSystems: [] },
        heatmapSubjectIDs: [],
        subjectListFilter: {
          grouped: true,
          sortBy: MAP_LAYER_SORT_VALUES.ALPHABETICAL,
          sortDirection: SORT_DIRECTION.down,
          text: '',
        },
        subjectTrackState: { pinned: [], visible: [] },
        userPreferences: {},
      },
    };
  });

  const buildSubjectGroupTree = () => <Provider store={mockStore(state)}>
    <TrackerContext.Provider value={{ track: jest.fn() }}>
      <Routes>
        <Route element={<SubjectGroup />} path="/subjects/groups/:subjectGroupId" />

        <Route element={null} path="*" />
      </Routes>

      <LocationDisplay />
    </TrackerContext.Provider>
  </Provider>;

  const renderSubjectGroup = (subjectGroupId = 'rangers') => render(
    buildSubjectGroupTree(),
    { initialEntries: [`/subjects/groups/${subjectGroupId}`] }
  );

  const addCameraToConvoy = () => {
    const rangers = state.data.subjectGroups[0];
    const north = rangers.subgroups[0];
    const convoy = north.subgroups[0];
    const vehicle = state.data.subjectTypes.types[1];

    state = {
      ...state,
      data: {
        ...state.data,
        subjectGroups: [
          {
            ...rangers,
            subgroups: [{ ...north, subgroups: [{ ...convoy, subjects: [...convoy.subjects, 'Camera 1'] }] }],
          },
          ...state.data.subjectGroups.slice(1),
        ],
        subjectStore: { ...state.data.subjectStore, 'Camera 1': makeSubject('Camera 1', 'camera', 'vehicle') },
        subjectSubtypeSchemas: { ...state.data.subjectSubtypeSchemas, camera: { isLoading: true } },
        subjectTypes: {
          ...state.data.subjectTypes,
          types: [
            state.data.subjectTypes.types[0],
            {
              ...vehicle,
              subtypes: [...vehicle.subtypes, { display: 'Camera', subject_type: 'vehicle', value: 'camera' }],
            },
          ],
        },
      },
    };
  };

  const getSubjectsCrumb = () => within(screen.getByRole('navigation', { name: 'Subject navigation' }))
    .getByRole('link', { name: 'Subjects' });

  test('shows a loader until the subject groups load', () => {
    state.data.subjectGroups = [];
    state.data.subjectGroupsStatus.isLoaded = false;
    renderSubjectGroup();

    expect(screen.getByText('Loading the subject group')).toBeInTheDocument();
    expect(screen.getByTestId('subjectGroup-location')).toHaveTextContent('/subjects/groups/rangers');
  });

  test('keeps the page header, with its way back to the Subjects tab, while the subject group loads', () => {
    state.data.subjectGroups = [];
    state.data.subjectGroupsStatus.isLoaded = false;
    renderSubjectGroup();

    expect(getSubjectsCrumb()).toHaveAttribute('href', '/subjects');
    expect(screen.getByRole('link', { name: 'Close sidebar' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('heading', { name: 'Rangers' })).not.toBeInTheDocument();
  });

  test('shows a loader until the subject types load', () => {
    state.data.subjectTypes = { error: null, isLoaded: false, types: [] };
    renderSubjectGroup();

    expect(screen.getByText('Loading the subject group')).toBeInTheDocument();
    expect(screen.queryByText('There are no subjects in this group.')).not.toBeInTheDocument();
  });

  test('goes back to the Subjects tab when the user cannot see the subject group', () => {
    renderSubjectGroup('unknown');

    expect(screen.getByTestId('subjectGroup-location')).toHaveTextContent(/^\/subjects$/);
  });

  test('goes back to the Subjects tab, which explains the error, when the subject groups fail to load', () => {
    state.data.subjectGroups = [];
    state.data.subjectGroupsStatus.error = new Error('Network error');
    renderSubjectGroup();

    expect(screen.getByTestId('subjectGroup-location')).toHaveTextContent(/^\/subjects$/);
  });

  test('goes back to the Subjects tab, which explains the error, when the subject types fail to load', () => {
    state.data.subjectTypes = { error: new Error('Network error'), isLoaded: true, types: [] };
    renderSubjectGroup();

    expect(screen.getByTestId('subjectGroup-location')).toHaveTextContent(/^\/subjects$/);
  });

  test('fetches the schema of each subtype of the subjects under the group, at any depth, never requested', () => {
    state.data.subjectSubtypeSchemas = {};
    renderSubjectGroup();

    expect(fetchSubjectSubtypeSchema).toHaveBeenCalledTimes(3);
    expect(fetchSubjectSubtypeSchema).toHaveBeenCalledWith('jeep');
    expect(fetchSubjectSubtypeSchema).toHaveBeenCalledWith('ranger');
    expect(fetchSubjectSubtypeSchema).toHaveBeenCalledWith('truck');
  });

  test('does not fetch a schema already requested, nor that of a subtype DAS no longer lists', () => {
    state.data.subjectStore['Ranger 1'] = makeSubject('Ranger 1', 'retired', 'person');
    renderSubjectGroup();

    expect(fetchSubjectSubtypeSchema).not.toHaveBeenCalled();
  });

  test('shows a loader in place of its tables, below its header, until the schemas of its subtypes load', () => {
    state.data.subjectSubtypeSchemas.jeep = { isLoading: true };
    renderSubjectGroup();

    expect(screen.getByRole('heading', { level: 2, name: 'Rangers' })).toBeVisible();
    expect(screen.getByText('Loading the subject group')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('clips the skeleton of its tables while they load, rather than scrolling it', () => {
    state.data.subjectSubtypeSchemas.jeep = { isLoading: true };
    renderSubjectGroup();

    expect(screen.getByText('Loading the subject group').parentElement).toHaveClass('body loading');
  });

  test('shows a loader in place of its tables until it requests the schemas of its subtypes', () => {
    delete state.data.subjectSubtypeSchemas.jeep;
    renderSubjectGroup();

    expect(screen.getByText('Loading the subject group')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('keeps its tables, and the focus in them, when a subject of a subtype whose schema is loading joins', () => {
    const { rerender } = renderSubjectGroup();
    screen.getByRole('checkbox', { name: 'Show Ranger 1 on the map' }).focus();

    addCameraToConvoy();
    rerender(buildSubjectGroupTree());

    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(screen.queryByText('Loading the subject group')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Show Ranger 1 on the map' })).toHaveFocus();
  });

  test('waits again for the schemas of the subtypes of another group it opens', async () => {
    const { rerender } = renderSubjectGroup();
    addCameraToConvoy();
    rerender(buildSubjectGroupTree());

    await userEvent.click(screen.getByRole('rowheader', { name: 'Convoy' }));

    expect(screen.getByText('Loading the subject group')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('lists its subjects even when the schema of one of their subtypes fails to load', () => {
    renderSubjectGroup();

    expect(within(screen.getByRole('table', { name: 'North' })).getByRole('rowheader', { name: 'Truck 1' }))
      .toBeInTheDocument();
    expect(screen.queryByText('Loading the subject group')).not.toBeInTheDocument();
  });

  test('leads back to the Subjects tab', () => {
    renderSubjectGroup();

    expect(getSubjectsCrumb()).toHaveAttribute('href', '/subjects');
  });

  test('says in its breadcrumb that the page is a subject group, not a subject', () => {
    renderSubjectGroup();

    expect(screen.getByRole('navigation', { name: 'Subject navigation' })).toHaveTextContent('Rangers (Subject Group)');
  });

  test('titles the page with the subject group', () => {
    renderSubjectGroup();

    expect(screen.getByRole('heading', { level: 2, name: 'Rangers' })).toBeVisible();
  });

  test('says below its title that the page is a subject group, not a subject', () => {
    renderSubjectGroup();

    expect(screen.getByText('Subject Group')).toBeVisible();
  });

  test('moves the focus to its title when it opens, and when it opens another group', async () => {
    renderSubjectGroup();

    expect(screen.getByRole('heading', { level: 2, name: 'Rangers' })).toHaveFocus();

    await userEvent.click(screen.getByRole('rowheader', { name: 'Convoy' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Convoy' })).toHaveFocus();
  });

  test('controls every subject of the subject group on the map', () => {
    renderSubjectGroup();

    expect(screen.getByRole('button', { name: 'Zoom to Rangers bounds' })).toBeInTheDocument();
  });

  test('lists the subjects of the group with no heading, then those of each group under it under its name', () => {
    renderSubjectGroup();

    expect(screen.getAllByRole('table').map((table) => table.querySelector('caption').textContent))
      .toEqual(['Rangers', 'North']);
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['North']);
  });

  test('lists every subject under the group in one table under no heading when the list is not grouped', () => {
    state.view.subjectListFilter.grouped = false;
    renderSubjectGroup();

    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  test('gives each table a column for each field its subjects feature', () => {
    renderSubjectGroup();

    expect(within(screen.getByRole('table', { name: 'North' })).getByRole('columnheader', { name: 'Call Sign' }))
      .toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'North' })).getByRole('rowheader', { name: 'Truck 1' }))
      .toBeInTheDocument();
  });

  test('leads to the page of a group nested deeper', async () => {
    renderSubjectGroup();

    expect(screen.getAllByRole('table')).toHaveLength(2);

    await userEvent.click(screen.getByRole('rowheader', { name: 'Convoy' }));

    expect(screen.getByTestId('subjectGroup-location')).toHaveTextContent('/subjects/groups/convoy');
    expect(screen.getByRole('heading', { level: 2, name: 'Convoy' })).toBeVisible();
    expect(getSubjectsCrumb()).toHaveAttribute('href', '/subjects');
  });

  test('says when the subject group has no subjects', () => {
    renderSubjectGroup('empty');

    expect(screen.getByText('There are no subjects in this group.')).toBeVisible();
  });

  test('says when no subject matches the search', () => {
    state.view.subjectListFilter.text = 'elephant';
    renderSubjectGroup();

    expect(screen.getByText('No subjects match your search.')).toBeVisible();
  });
});
