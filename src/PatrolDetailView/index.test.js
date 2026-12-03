import { http, HttpResponse } from 'msw/http';
import { Provider } from 'react-redux';
import { setupServer } from 'msw/node';
import { useLocation, useSearchParams } from 'react-router';
import userEvent from '@testing-library/user-event';

import AddItemButton from '../AddItemButton';
import { API_URL } from '../constants';
import { createMapMock } from '../__test-helpers/mocks';
import { executeSaveActions } from '../utils/save';
import { EVENT_API_URL } from '../ducks/events';
import { GPS_FORMATS } from '../utils/location';
import { MapContext } from '../MapContext';
import { mockStore } from '../__test-helpers/MockStore';
import NavigationWrapper from '../__test-helpers/navigationWrapper';
import { patrolDefaultStoreData, scheduledPatrol } from '../__test-helpers/fixtures/patrols';
import PatrolDetailView from './';
import { PATROLS_API_URL, UPDATE_PATROL_SUCCESS } from '../ducks/patrols';
import { TAB_KEYS } from '../constants';
import { TrackerContext } from '../utils/analytics';
import useNavigate from '../hooks/useNavigate';
import { notes } from '../__test-helpers/fixtures/reports';
import { SidebarScrollProvider } from '../SidebarScrollContext';
import { act, render, screen, waitFor, within } from '../test-utils';

jest.mock('mapbox-gl', () => ({
  ...jest.requireActual('mapbox-gl'),
  Popup: class {
    addTo() {}
    on() {}
    remove() {}
    setDOMContent() {}
    setOffset() {}
    trackPointer() {}
  },
}));

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useLocation: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('../AddItemButton', () => jest.fn());

jest.mock('../hooks/useNavigate', () => jest.fn());

jest.mock('../utils/save', () => ({
  ...jest.requireActual('../utils/save'),
  executeSaveActions: jest.fn(),
}));

const server = setupServer(
  http.get(
    `${PATROLS_API_URL}:id`, () => HttpResponse.json({ data: scheduledPatrol })
  ),
  http.get(
    `${API_URL}subject/:id/tracks/`, () => HttpResponse.json({ data: {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [
                -100.2459453,
                25.6849756
              ],
              [
                -100.2682902948611,
                25.685682147469063
              ],
              [
                -100.2688026303226,
                25.69030166157174
              ],
              [
                -100.1622343,
                25.7839992
              ],
            ]
          },
          properties: {
            title: 'Alan Calvillo',
            subject_type: 'person',
            subject_subtype: 'ranger',
            id: 'd148be7a-09ae-441d-a3d5-2f7ad2d0197a',
            stroke: '',
            'stroke-opacity': 1,
            'stroke-width': 2,
            image: 'https://stage.pamdas.org/static/ranger-black.svg',
            last_voice_call_start_at: null,
            location_requested_at: null,
            radio_state_at: '1970-01-01T00:00:00+00:00',
            radio_state: 'na',
            coordinateProperties: {
              times: [
                '2024-01-05T16:15:37+00:00',
                '2024-01-03T22:25:56+00:00',
                '2024-01-03T21:48:19+00:00',
              ]
            }
          }
        }
      ]
    } })
  ),
  http.patch(
    `${EVENT_API_URL}:id`, () => HttpResponse.json({ data: {} })
  ),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('PatrolDetailView', () => {
  const user = {
    username: 'admin',
    first_name: 'DAS',
    last_name: 'Admin',
    id: '3880239a-ffcd-47a8-9035-0ce3c9d90bdd',
    content_type: 'accounts.user'
  };

  let AddItemButtonMock,
    builtStore,
    executeSaveActionsMock,
    map,
    mockPatrol,
    navigate,
    renderWithWrapper,
    store,
    useLocationMock,
    useSearchParamsMock,
    useNavigateMock,
    Wrapper;

  beforeEach(() => {
    AddItemButtonMock = jest.fn(() => <button />);
    AddItemButton.mockImplementation(AddItemButtonMock);
    navigate = jest.fn();
    executeSaveActionsMock = jest.fn(() => Promise.resolve());
    executeSaveActions.mockImplementation(executeSaveActionsMock);
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/new', state: { temporalId: '1234' } }));
    useLocation.mockImplementation(useLocationMock);
    useNavigateMock = jest.fn(() => navigate);
    useNavigate.mockImplementation(useNavigateMock);
    useSearchParamsMock = jest.fn(() => ([new URLSearchParams({ 'patrol-type': 'dog_patrol' })]));
    useSearchParams.mockImplementation(useSearchParamsMock);

    mockPatrol = {
      id: '123',
      priority: 0,
      state: 'open',
      objective: null,
      serial_number: 1595,
      title: 'The great patrol',
      files: [],
      notes: notes,
      patrol_segments: [
        {
          id: '123',
          patrol_type: 'The_Great_Patrol',
          leader: {
            content_type: 'observations.subject',
            id: '456',
            name: 'Alex',
            subject_type: 'person',
            subject_subtype: 'ranger',
            common_name: null,
            additional: {},
            created_at: '2021-08-31T14:42:06.701541-07:00',
            updated_at: '2021-08-31T14:42:06.701557-07:00',
            is_active: true,
            tracks_available: false,
            image_url: '/static/ranger-black.svg'
          },
          scheduled_start: null,
          scheduled_end: '2022-01-08T10:17:00-08:00',
          time_range: {
            start_time: '2022-01-18T13:42:39.502000-08:00',
            end_time: null
          },
          start_location: null,
          end_location: null,
          events: [],
          image_url: 'https://develop.pamdas.org/static/sprite-src/suspicious_person_rep.svg',
          icon_id: 'suspicious_person_rep',
          updates: [],
        },
      ],
      updates: [{
        message: 'Patrol Added',
        time: '2023-04-04T18:41:53.737181+00:00',
        user,
        type: 'add_patrol'
      }],
    };

    store = patrolDefaultStoreData;
    store.data.patrolStore = { 123: mockPatrol };
    store.data.subjectStore = {};
    store.data.user = { permissions: { patrol: ['change'] } };
    store.data.userContent = {};
    store.view.userPreferences = { gpsFormat: Object.values(GPS_FORMATS)[0] };
    store.view.mapLocationSelection = {};
    store.view.coordinateReferenceSystems = {
      selectedCoordinateRepresentations: Object.values(GPS_FORMATS),
      storedSystems: [],
    };
    store.view.systemConfig = {};

    map = createMapMock();

    // eslint-disable-next-line react/display-name
    Wrapper = ({ children }) => {
      builtStore = mockStore(store);
      return <Provider store={builtStore}>
        <NavigationWrapper>
          <MapContext.Provider value={map}>
            <TrackerContext.Provider value={{ track: jest.fn() }}>
              <SidebarScrollProvider>
                {children}
              </SidebarScrollProvider>
            </TrackerContext.Provider>
          </MapContext.Provider>
        </NavigationWrapper>
      </Provider>;
    };

    renderWithWrapper = (Component, wrapper = Wrapper) => render(Component, { wrapper });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('redirects to /patrols if user tries to create a new patrol with an invalid patrolType', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/new', state: {} }),);
    useLocation.mockImplementation(useLocationMock);
    useSearchParamsMock = jest.fn(() => ([new URLSearchParams({ 'patrol-type': 'invalid' })]));
    useSearchParams.mockImplementation(useSearchParamsMock);

    renderWithWrapper(<PatrolDetailView />);

    await waitFor(() => {
      expect(navigate).toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith('/patrols', { replace: true });
    });
  });

  test('redirects to the same route assignin a temporal id in case it is missing', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/new', search: '?patrol-type=1234', state: {} }),);
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    await waitFor(() => {
      expect(navigate).toHaveBeenCalled();
      expect(navigate.mock.calls[0][0]).toBe('/patrols/new?patrol-type=1234');
      expect(navigate.mock.calls[0][1]).toHaveProperty('replace');
      expect(navigate.mock.calls[0][1]).toHaveProperty('state');
      expect(navigate.mock.calls[0][1].state).toHaveProperty('temporalId');
    });
  });

  test('fetches the patrol data if there is an id specified in the URL', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols/456' })));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const actions = builtStore.getActions();

    await waitFor(() => {
      expect(actions[0].type).toBe(UPDATE_PATROL_SUCCESS);
    });
  });

  test('does not fetch the patrol data nor the tracks if the id is "new"', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols/new' })));
    useLocation.mockImplementation(useLocationMock);

    store.data.eventStore = { 123: scheduledPatrol };
    renderWithWrapper(<PatrolDetailView />);

    const actions = builtStore.getActions();

    await waitFor(() => {
      actions.forEach((action) => expect(action.type).not.toBe(UPDATE_PATROL_SUCCESS));
    });
  });

  test('does not fetch the patrol data and fetches the leader tracks if the patrol is in the store but the tracks are not', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols/123' })));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const actions = builtStore.getActions();

    await waitFor(() => {
      actions.forEach((action) => expect(action.type).not.toBe(UPDATE_PATROL_SUCCESS));
    });
  });

  test('updates the title when user types in it', async () => {
    renderWithWrapper(<PatrolDetailView />);

    const titleInput = await screen.findByTestId('patrolDetailView-header-title');

    expect(titleInput).toHaveTextContent('Dog Patrol');

    await userEvent.type(titleInput, '2');

    expect(titleInput).toHaveTextContent('2');
  });

  test('sets the start location when user changes it', async () => {
    renderWithWrapper(<PatrolDetailView />);

    const startLocationPickerButton = screen.getByLabelText('Start Location');
    await userEvent.click(startLocationPickerButton);
    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    act(() => map.__test__.fireHandlers('click', { lngLat: { lng: 88, lat: 55 } }));

    expect(within(startLocationPickerButton).getByRole('textbox')).toHaveValue('55.000000°, 88.000000°');
  });

  test('sets the start date when user changes it', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const startDatePicker = await screen.findByTestId('patrolDetailView-planSection-startDatePicker');
    const startDatePickerOpenCalendarButton = await within(startDatePicker).findByLabelText('Open calendar');
    await userEvent.click(startDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Thursday, January 20th, 2022' }));

    expect(await within(startDatePicker).findByTestId('datePicker-input')).toHaveValue('2022-01-20');
  });

  test('sets the start time when user changes it', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const startTimePicker = await screen.findByTestId('patrolDetailView-planSection-startTimePicker');
    const startTimePickerOpenOptionsButton = await within(startTimePicker).findByLabelText('Open time options');
    await userEvent.click(startTimePickerOpenOptionsButton);
    const optionsList = await screen.findByTestId('timePicker-optionsList');
    const timeOptionsListItems = await within(optionsList).findAllByRole('option');
    await userEvent.click(timeOptionsListItems[2]);

    expect(await within(startTimePicker).findByTestId('timePicker-input')).toHaveValue('00:30');
  });

  test('sets the end location when user changes it', async () => {
    renderWithWrapper(<PatrolDetailView />);

    const endLocationPickerButton = screen.getByLabelText('End Location');
    await userEvent.click(endLocationPickerButton);
    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    act(() => map.__test__.fireHandlers('click', { lngLat: { lng: 88, lat: 55 } }));

    expect(within(endLocationPickerButton).getByRole('textbox')).toHaveValue('55.000000°, 88.000000°');
  });

  test('sets the end date when user changes it', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const endDatePicker = await screen.findByTestId('patrolDetailView-planSection-endDatePicker');
    const endDatePickerOpenCalendarButton = await within(endDatePicker).findByLabelText('Open calendar');
    await userEvent.click(endDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Thursday, January 20th, 2022' }));

    expect(await within(endDatePicker).findByTestId('datePicker-input')).toHaveValue('2022-01-20');
  });

  test('end time is disabled while there is no end date', async () => {
    mockPatrol.patrol_segments[0].scheduled_end = null;
    store.data.patrolStore = { 123: mockPatrol };

    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const endTimePicker = await screen.findByTestId('patrolDetailView-planSection-endTimePicker');

    expect(endTimePicker).toHaveClass('disabled');
  });

  test('sets the end time when user changes it', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    const endDatePicker = await screen.findByTestId('patrolDetailView-planSection-endDatePicker');
    const endDatePickerOpenCalendarButton = await within(endDatePicker).findByLabelText('Open calendar');
    await userEvent.click(endDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Thursday, January 20th, 2022' }));

    const endTimePicker = await screen.findByTestId('patrolDetailView-planSection-endTimePicker');
    const endTimePickerOpenOptionsButton = await within(endTimePicker).findByLabelText('Open time options');
    await userEvent.click(endTimePickerOpenOptionsButton);
    const optionsList = await screen.findByTestId('timePicker-optionsList');
    const timeOptionsListItems = await within(optionsList).findAllByRole('option');
    await userEvent.click(timeOptionsListItems[2]);

    expect(await within(endTimePicker).findByTestId('timePicker-input')).toHaveValue('00:30');
  });

  test('sets the objective when user changes it', async () => {
    renderWithWrapper(<PatrolDetailView />);

    const objectiveInput = await screen.getByTestId('patrolDetailView-objectiveTextArea');

    expect(objectiveInput).not.toHaveTextContent('great objective');

    await userEvent.type(objectiveInput, 'great objective');

    expect(objectiveInput).toHaveTextContent('great objective');
  });

  test('hides the detail view when clicking the cancel button', async () => {
    renderWithWrapper(<PatrolDetailView />);

    expect(navigate).toHaveBeenCalledTimes(0);

    const cancelButton = await screen.findByText('Cancel');
    await userEvent.click(cancelButton);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(`/${TAB_KEYS.PATROLS}`);
  });

  test('displays a new note', async () => {
    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.queryByTestId('note-icon'))).toBeNull();

    const addNoteButton = await screen.findByTestId('addNoteButton');
    await userEvent.click(addNoteButton);

    expect((await screen.findAllByTestId('note-icon'))).toHaveLength(1);
  });

  test('deletes a new note', async () => {
    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.queryByTestId('note-icon'))).toBeNull();

    const addNoteButton = await screen.findByTestId('addNoteButton');
    await userEvent.click(addNoteButton);
    const deleteNoteButton = await screen.findByTestId('activitySection-deleteIcon-');
    await userEvent.click(deleteNoteButton);

    expect((await screen.queryByTestId('note-icon'))).toBeNull();
  });

  test('shows invalid dates modal and does not save if dates are invalid', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    expect(executeSaveActions).toHaveBeenCalledTimes(0);

    const endDatePicker = await screen.findByTestId('patrolDetailView-planSection-endDatePicker');
    const endDatePickerOpenCalendarButton = await within(endDatePicker).findByLabelText('Open calendar');
    await userEvent.click(endDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Thursday, January 20th, 2022' }));

    const startDatePicker = await screen.findByTestId('patrolDetailView-planSection-startDatePicker');
    const startDatePickerOpenCalendarButton = await within(startDatePicker).findByLabelText('Open calendar');
    await userEvent.click(startDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Friday, January 21st, 2022' }));

    const saveButton = await screen.findByText('Save');
    await userEvent.click(saveButton);

    expect(executeSaveActions).toHaveBeenCalledTimes(0);
    expect((await screen.findByText('Invalid Patrol Times'))).toBeDefined();
  });

  test('executes save actions when clicking save and navigates to patrol feed', async () => {
    renderWithWrapper(<PatrolDetailView />);

    const titleInput = (await screen.findAllByRole('textbox'))[0];
    await userEvent.type(titleInput, '2');
    await userEvent.tab();

    expect(executeSaveActions).toHaveBeenCalledTimes(0);

    const saveButton = await screen.findByText('Save');
    await userEvent.click(saveButton);

    await waitFor(() => {
      expect(executeSaveActions).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith(`/${TAB_KEYS.PATROLS}`);
    });
  });

  test('can not add a second note without saving the first one', async () => {
    window.alert = jest.fn();

    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.queryByTestId('note-icon'))).toBeNull();
    expect(window.alert).toHaveBeenCalledTimes(0);

    const addNoteButton = await screen.findByTestId('addNoteButton');
    await userEvent.click(addNoteButton);
    await userEvent.click(addNoteButton);

    expect(window.alert).toHaveBeenCalledTimes(1);
    expect((await screen.findAllByTestId('note-icon'))).toHaveLength(1);
  });

  test('does not display the activity section nor its anchor if there are no items to show', async () => {
    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.queryByTestId('detailView-activitySection'))).toBeNull();
    expect((await screen.queryByTestId('quickLinks-anchor-Activity'))).toBeNull();
  });

  test('displays the activity section and its anchor after adding an item', async () => {
    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.queryByTestId('detailView-activitySection'))).toBeNull();
    expect((await screen.queryByTestId('quickLinks-anchor-Activity'))).toBeNull();

    const addNoteButton = await screen.findByTestId('addNoteButton');
    await userEvent.click(addNoteButton);

    expect((await screen.findByTestId('detailView-activitySection'))).toBeDefined();
    expect((await screen.findByTestId('quickLinks-anchor-Activity'))).toBeDefined();
  });

  test('does not display neither the history section nor its anchor if the patrol is new', async () => {
    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.queryByTestId('patrolDetailView-historySection'))).toBeNull();
    expect((await screen.queryByTestId('quickLinks-anchor-History'))).toBeNull();
  });

  test('displays the history section and its anchor if the patrol is saved', async () => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);

    renderWithWrapper(<PatrolDetailView />);

    expect((await screen.findByTestId('detailView-historySection'))).toBeDefined();
    expect((await screen.findByTestId('quickLinks-anchor-History'))).toBeDefined();
  });

  const renderAndAssertNoteEdition = async (updatedText, noteId) => {
    useLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }));
    useLocation.mockImplementation(useLocationMock);
    renderWithWrapper(<PatrolDetailView/>);

    const editNoteIcon = await screen.findByTestId(`activitySection-editIcon-${noteId}`);
    await userEvent.click(editNoteIcon);

    const noteTextArea = await screen.findByTestId(`activitySection-noteTextArea-${noteId}`);
    await userEvent.type(noteTextArea, updatedText);

    const doneNoteButton = await screen.findByTestId(`activitySection-noteDone-${noteId}`);
    await userEvent.click(doneNoteButton);

    const textArea = await screen.findByTestId(`activitySection-noteTextArea-${noteId}`);
    return { textArea, doneNoteButton, };
  };

  test('user can cancel the edit of a note', async () => {
    const [note] = notes;
    const updatedText = 'edition';
    const { textArea, doneNoteButton } = await renderAndAssertNoteEdition(updatedText, note.id);

    expect(textArea).toHaveValue(`${note.text}${updatedText}`);

    const cancelButton = await screen.findByText('Cancel');
    await userEvent.click(cancelButton);

    expect(textArea).toHaveTextContent(note.text);
    expect( (await screen.queryByText(doneNoteButton)) ).toBeNull();
  });

  test('saves a new edited note', async () => {
    const updatedText = ' with changes';
    const [note] = notes;
    const { textArea, doneNoteButton } = await renderAndAssertNoteEdition(updatedText, note.id);

    expect(textArea.value).toBe(`${note.text}${updatedText}`);
    expect(doneNoteButton).not.toBeInTheDocument();
  });

  test('empty spaces at the end of a note get trimmed before saving', async () => {
    const updatedText = ' with spaces  ';
    const [note] = notes;
    const { textArea } = await renderAndAssertNoteEdition(updatedText, note.id);

    expect(textArea.value).toBe(`${note.text} with spaces`);
  });

  describe('the warning prompt', () => {
    let actualUseNavigate;

    beforeEach(() => {
      actualUseNavigate = jest.requireActual('../hooks/useNavigate');
      useNavigate.mockImplementation(actualUseNavigate.default);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    test('showing a warning prompt for unsaved changes', async () => {
      renderWithWrapper(<PatrolDetailView />);

      const titleInput = await screen.findByTestId('patrolDetailView-header-title');
      await userEvent.type(titleInput, '2');
      titleInput.blur();

      const cancelButton = await screen.findByText('Cancel');
      await userEvent.click(cancelButton);

      expect(await screen.findByText('Unsaved Changes')).toBeInTheDocument();
      expect(await screen.findByText('There are unsaved changes. Would you like to go back, discard the changes, or save and continue?')).toBeInTheDocument();
    });

    test('saving unsaved changes', async () => {
      renderWithWrapper(<PatrolDetailView />);

      const titleTextBox = await screen.findByTestId('patrolDetailView-header-title');
      await userEvent.type(titleTextBox, '2');
      await userEvent.tab();

      const cancelButton = await screen.findByText('Cancel');
      await userEvent.click(cancelButton);

      expect(executeSaveActions).toHaveBeenCalledTimes(0);
      expect(navigate).toHaveBeenCalledTimes(0);

      await screen.findByText('Unsaved Changes');
      await screen.findByText('There are unsaved changes. Would you like to go back, discard the changes, or save and continue?');

      const promptSaveBtn = await screen.findByTestId('navigation-prompt-positive-continue-btn');
      promptSaveBtn.click();

      await waitFor(() => {
        expect(executeSaveActions).toHaveBeenCalledTimes(1);
      });
    });

    test('displays a new attachment', async () => {
      renderWithWrapper(<PatrolDetailView />);

      expect((await screen.queryByTestId('attachment-icon'))).toBeNull();

      const addAttachmentButton = await screen.findByTestId('addAttachmentButton');
      const fakeFile = new File(['fake'], 'fake.txt', { type: 'text/plain' });
      await userEvent.upload(addAttachmentButton, fakeFile);

      expect((await screen.findAllByTestId('attachment-icon'))).toHaveLength(1);
    });

    test('deletes a new attachment', async () => {
      renderWithWrapper(<PatrolDetailView />);

      expect((await screen.queryByTestId('attachment-icon'))).toBeNull();

      const addAttachmentButton = await screen.findByTestId('addAttachmentButton');
      const fakeFile = new File(['fake'], 'fake.txt', { type: 'text/plain' });
      await userEvent.upload(addAttachmentButton, fakeFile);
      const deleteAttachmentButton = await screen.findByTestId('activitySection-trashCan-fake.txt');
      await userEvent.click(deleteAttachmentButton);

      expect((await screen.queryByTestId('attachment-icon'))).toBeNull();
    });

    test('omits duplicated attachment files', async () => {
      window.alert = jest.fn();
      renderWithWrapper(<PatrolDetailView />);

      expect((await screen.queryByTestId('attachment-icon'))).toBeNull();

      const addAttachmentButton = await screen.findByTestId('addAttachmentButton');
      const fakeFile = new File(['fake'], 'fake.txt', { type: 'text/plain' });
      await userEvent.upload(addAttachmentButton, fakeFile);

      expect((await screen.findAllByTestId('attachment-icon'))).toHaveLength(1);

      const fakeFileAgain = new File(['fake'], 'fake.txt', { type: 'text/plain' });
      await userEvent.upload(addAttachmentButton, fakeFileAgain);

      expect((await screen.findAllByTestId('attachment-icon'))).toHaveLength(1);
    });

  });
});
