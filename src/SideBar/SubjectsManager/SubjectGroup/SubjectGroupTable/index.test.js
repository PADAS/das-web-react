import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { EMPTY_VALUE } from '../../../../constants';
import { FORM_ELEMENT_TYPES } from '../../../../utils/form-schemas/constants';
import { mockStore } from '../../../../__test-helpers/MockStore';
import { render, screen, within } from '../../../../test-utils';
import { TrackerContext } from '../../../../utils/analytics';

import SubjectGroupTable from './';

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="subjectGroupTable-location">{location.pathname}</p>;
};

const makeSubject = (id, overrides = {}) => ({
  id,
  last_position: {
    geometry: { coordinates: [10, 20], type: 'Point' },
    properties: { coordinateProperties: { time: '2024-01-02T10:00:00Z' } },
  },
  name: id,
  subject_subtype: 'ranger',
  subject_type: 'person',
  tracks_available: true,
  ...overrides,
});

const CALL_SIGN_FIELD = {
  field: { details: { label: 'Call Sign', value: 'call_sign' }, id: 'call_sign', type: FORM_ELEMENT_TYPES.TEXT },
  suffix: null,
};
const HEIGHT_FIELD = {
  field: { details: { label: 'Height', value: 'height' }, id: 'height', type: FORM_ELEMENT_TYPES.NUMERIC },
  suffix: 'cm',
};
const FUEL_FIELD = {
  field: { details: { label: 'Fuel', value: 'fuel' }, id: 'fuel', type: FORM_ELEMENT_TYPES.NUMERIC },
  suffix: 'L',
};
const RADIO_CALL_SIGN_FIELD = {
  field: { details: { label: 'Radio Call Sign', value: 'call_sign' }, id: 'call_sign', type: FORM_ELEMENT_TYPES.TEXT },
  suffix: null,
};
const TUSK_FIELD = {
  field: { details: { label: 'Tusks', value: 'tusks' }, id: 'tusks', type: FORM_ELEMENT_TYPES.TEXT },
  suffix: null,
};

const FEATURED_FIELDS_BY_SUBJECT_SUBTYPE_VALUE = new Map([
  ['ranger', [CALL_SIGN_FIELD, HEIGHT_FIELD]],
  ['truck', [RADIO_CALL_SIGN_FIELD, FUEL_FIELD]],
  ['elephant', [TUSK_FIELD]],
]);

describe('SideBar - SubjectsManager - SubjectGroup - SubjectGroupTable', () => {
  let subjectGroup;
  let track;

  beforeEach(() => {
    const subjects = [
      makeSubject('Ranger 1', {
          state: {
            attributes: { call_sign: { value: 'Alpha' }, height: { value: 180 } },
            updated_by: { event: { id: 'event-1', title: 'Ranger check-in' } },
          },
        }),
      makeSubject('Ranger 2', { state: { updated_by: { source: { name: 'Collar 42' } } } }),
      makeSubject('Ranger 3', { last_position: null }),
    ];
    subjectGroup = {
      childGroups: [],
      childSubjects: subjects,
      id: 'rangers/north',
      name: 'North',
      subjectGroupId: 'north',
      subjects,
    };
    track = jest.fn();
  });

  const renderSubjectGroupTable = (props = {}) => render(
    <Provider store={mockStore({
      data: { mapLayerFilter: { hiddenSubjectIDs: ['Ranger 3'] } },
      view: {
        coordinateReferenceSystems: { storedSystems: [] },
        heatmapSubjectIDs: [],
        subjectTrackState: { pinned: [], visible: [] },
        userPreferences: {},
      },
    })}>
      <TrackerContext.Provider value={{ track }}>
        <SubjectGroupTable
          featuredFieldsBySubjectSubtypeValue={FEATURED_FIELDS_BY_SUBJECT_SUBTYPE_VALUE}
          hasHeader
          subjectGroup={subjectGroup}
          {...props}
        />

        <LocationDisplay />
      </TrackerContext.Provider>
    </Provider>,
    { initialEntries: ['/subjects/groups/rangers'] }
  );

  const addChildGroup = () => {
    subjectGroup.childGroups = [{
      childGroups: [],
      childSubjects: [],
      id: 'rangers/north/east',
      name: 'East',
      subjectGroupId: 'east',
      subjects: [makeSubject('Ranger 4')],
    }];
  };

  const getRowCells = (subjectName) => within(screen.getByRole('row', { name: new RegExp(subjectName) }))
    .getAllByRole('cell');

  test('is a section named by its subject group', () => {
    renderSubjectGroupTable();

    expect(screen.getByRole('region', { name: 'North' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'North' })).toBeVisible();
    expect(screen.getByRole('table', { name: 'North' })).toBeInTheDocument();
  });

  test('controls the visibility of the whole group', () => {
    renderSubjectGroupTable();

    expect(screen.getByRole('checkbox', { name: 'Show North on the map' })).toBePartiallyChecked();
  });

  test('has no heading when it has no header, and keeps its subject group as its caption', () => {
    renderSubjectGroupTable({ hasHeader: false });

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Show North on the map' })).not.toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'North' })).toBeInTheDocument();
  });

  test('names its table generically when the list is not grouped', () => {
    renderSubjectGroupTable({ hasHeader: false, subjectGroup: { ...subjectGroup, name: null } });

    expect(screen.getByRole('table', { name: 'Subjects' })).toBeInTheDocument();
  });

  test('has a column for each featured field of its subjects, between the subject columns and the actions', () => {
    renderSubjectGroupTable();

    expect(screen.getAllByRole('columnheader').map((columnHeader) => columnHeader.textContent)).toEqual([
      'Shown on the map',
      'Name',
      'Last Update',
      'Updated By',
      'Call Sign',
      'Height',
      'Actions',
    ]);
  });

  test('heads each row with the name of its subject', () => {
    renderSubjectGroupTable();

    expect(screen.getAllByRole('rowheader').map((rowHeader) => rowHeader.textContent))
      .toEqual(['Ranger 1', 'Ranger 2', 'Ranger 3']);
  });

  test('shows when each subject was last updated', () => {
    renderSubjectGroupTable();

    expect(within(getRowCells('Ranger 1')[1]).getByRole('time'))
      .toHaveAttribute('dateTime', '2024-01-02T10:00:00.000Z');
    expect(getRowCells('Ranger 3')[1]).toHaveTextContent(EMPTY_VALUE);
  });

  test('links the event that last updated a subject', () => {
    renderSubjectGroupTable();

    expect(within(getRowCells('Ranger 1')[2]).getByRole('link', { name: 'Ranger check-in' }))
      .toHaveAttribute('href', '/events/event-1');
  });

  test('names the source that last updated a subject, or nothing when none did', () => {
    renderSubjectGroupTable();

    expect(getRowCells('Ranger 2')[2]).toHaveTextContent('Collar 42');
    expect(getRowCells('Ranger 3')[2]).toHaveTextContent(EMPTY_VALUE);
  });

  test('shows the value of each featured field, with its suffix', () => {
    renderSubjectGroupTable();

    expect(getRowCells('Ranger 1')[3]).toHaveTextContent('Alpha');
    expect(getRowCells('Ranger 1')[4]).toHaveTextContent('180 cm');
    expect(getRowCells('Ranger 2')[4]).toHaveTextContent(EMPTY_VALUE);
    expect(getRowCells('Ranger 2')[4]).not.toHaveTextContent('cm');
  });

  test('shares the column of a field featured by several subtypes, in the order of the subtypes', () => {
    subjectGroup.childSubjects = [makeSubject('Truck 1', { subject_subtype: 'truck' }), ...subjectGroup.childSubjects];
    renderSubjectGroupTable();

    expect(screen.getAllByRole('columnheader').map((columnHeader) => columnHeader.textContent).slice(4, -1))
      .toEqual(['Call Sign', 'Height', 'Fuel']);
  });

  test('reads each value as the subtype of its subject defines it, leaving out the fields it does not feature', () => {
    subjectGroup.childSubjects = [
      makeSubject('Truck 1', {
        state: { attributes: { call_sign: { value: 'T1' }, fuel: { value: 40 }, height: { value: 3 } } },
        subject_subtype: 'truck',
      }),
      ...subjectGroup.childSubjects,
    ];
    renderSubjectGroupTable();

    expect(getRowCells('Truck 1').slice(3, -1).map((cell) => cell.textContent)).toEqual(['T1', EMPTY_VALUE, '40 L']);
    expect(getRowCells('Ranger 1')[5]).toHaveTextContent(EMPTY_VALUE);
  });

  test('controls each subject on the map', () => {
    renderSubjectGroupTable();

    expect(within(getRowCells('Ranger 3')[0]).getByRole('checkbox', { name: 'Show Ranger 3 on the map' }))
      .not.toBeChecked();
    expect(within(getRowCells('Ranger 1')[5]).getByRole('button', { name: 'Jump to Ranger 1' })).toBeEnabled();
  });

  test('links each subject to its page', async () => {
    renderSubjectGroupTable();

    await userEvent.click(screen.getByRole('link', { name: 'View Ranger 2' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent('/subjects/Ranger 2');
    expect(track).toHaveBeenCalledWith('Open a subject');
  });

  test('opens the page of a subject when the user clicks its row outside its controls', async () => {
    renderSubjectGroupTable();

    await userEvent.click(screen.getByRole('rowheader', { name: 'Ranger 2' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent('/subjects/Ranger 2');
    expect(track).toHaveBeenCalledWith('Open a subject');
  });

  test('does not open the page of a subject when the user clicks a control of its row', async () => {
    renderSubjectGroupTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show Ranger 2 on the map' }));
    await userEvent.click(screen.getByRole('button', { name: 'Show the track of Ranger 2' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent(/^\/subjects\/groups\/rangers$/);
  });

  test('opens the page of its subject group when the user clicks its header outside its checkbox', async () => {
    renderSubjectGroupTable();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show North on the map' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent(/^\/subjects\/groups\/rangers$/);

    await userEvent.click(screen.getByRole('heading', { name: 'North' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent('/subjects/groups/north');
    expect(track).toHaveBeenCalledWith('Open a subject group');
  });

  test('links its subject group to its page from a link in its header, not from its heading', () => {
    renderSubjectGroupTable();

    expect(screen.getByRole('link', { name: 'View North' })).toHaveAttribute('href', '/subjects/groups/north');
    expect(within(screen.getByRole('heading', { name: 'North' })).queryByRole('link')).not.toBeInTheDocument();
  });

  test('controls every subject of its subject group on the map from its header', async () => {
    renderSubjectGroupTable();

    expect(screen.getByRole('button', { name: 'Add North to the heatmap' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom to North bounds' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Show the tracks of North' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent(/^\/subjects\/groups\/rangers$/);
  });

  test('leaves out the map controls of its subject group when it has no header', () => {
    renderSubjectGroupTable({ hasHeader: false });

    expect(screen.queryByRole('button', { name: 'Zoom to North bounds' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'View North' })).not.toBeInTheDocument();
  });

  test('lists each subject group its subject group holds after its subjects, across the subject columns', () => {
    addChildGroup();
    renderSubjectGroupTable();

    expect(screen.getAllByRole('rowheader').map((rowHeader) => rowHeader.textContent))
      .toEqual(['Ranger 1', 'Ranger 2', 'Ranger 3', 'East']);
    expect(screen.getByRole('rowheader', { name: 'East' })).toHaveAttribute('colspan', '5');
  });

  test('controls every subject under a subject group it lists on the map', () => {
    addChildGroup();
    renderSubjectGroupTable();

    expect(screen.getByRole('checkbox', { name: 'Show East on the map' })).toBeChecked();
  });

  test('opens the page of a subject group it lists from its link or a click on its row', async () => {
    addChildGroup();
    renderSubjectGroupTable();

    expect(screen.getByRole('link', { name: 'View East' })).toHaveAttribute('href', '/subjects/groups/east');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show East on the map' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent(/^\/subjects\/groups\/rangers$/);

    await userEvent.click(screen.getByRole('rowheader', { name: 'East' }));

    expect(screen.getByTestId('subjectGroupTable-location')).toHaveTextContent('/subjects/groups/east');
    expect(track).toHaveBeenCalledWith('Open a subject group');
  });

  test('leaves out the subject column titles when it lists only subject groups', () => {
    addChildGroup();
    subjectGroup.childSubjects = [];
    renderSubjectGroupTable();

    expect(screen.queryByRole('columnheader')).not.toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'East' })).toBeInTheDocument();
  });
});
