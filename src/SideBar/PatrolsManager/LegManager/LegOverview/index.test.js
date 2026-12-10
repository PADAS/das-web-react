import { Provider } from 'react-redux';
import { Link, Route, Routes, useLocation } from 'react-router';
import { toast } from 'react-toastify';
import userEvent from '@testing-library/user-event';

import { createMapMock } from '../../../../__test-helpers/mocks';
import { addEventToPatrol, fetchEvent } from '../../../../ducks/events';
import {
  fetchDefaultPatrolSegmentTypeSchema,
  fetchPatrolTypeSchema,
} from '../../../../ducks/patrol-schemas';
import { attachPatrolFile, fetchPatrol, updatePatrol } from '../../../../ducks/patrols';
import { GPS_FORMATS } from '../../../../utils/location';
import { MapContext } from '../../../../MapContext';
import { mockStore } from '../../../../__test-helpers/MockStore';
import { multiLegPatrol } from '../../../../__test-helpers/fixtures/patrols';
import patrolTypes from '../../../../__test-helpers/fixtures/patrol-types';
import { PERMISSION_KEYS, PERMISSIONS, SYSTEM_CONFIG_FLAGS } from '../../../../constants';
import { act, render, screen, waitFor } from '../../../../test-utils';
import { TRACK_LENGTH_ORIGINS } from '../../../../ducks/tracks';
import { uploadFile } from '../../../../ducks/user-content';
import useNavigate from '../../../../hooks/useNavigate';

import LegOverview from './';

jest.mock('../../../../ducks/events', () => ({
  ...jest.requireActual('../../../../ducks/events'),
  addEventToPatrol: jest.fn(),
  fetchEvent: jest.fn(),
}));

jest.mock('../../../../ducks/patrol-schemas', () => ({
  ...jest.requireActual('../../../../ducks/patrol-schemas'),
  fetchDefaultPatrolSegmentTypeSchema: jest.fn(),
  fetchPatrolTypeSchema: jest.fn(),
}));

jest.mock('../../../../ducks/patrols', () => ({
  ...jest.requireActual('../../../../ducks/patrols'),
  attachPatrolFile: jest.fn(),
  fetchPatrol: jest.fn(),
  updatePatrol: jest.fn(),
}));

jest.mock('../../../../ducks/user-content', () => ({
  ...jest.requireActual('../../../../ducks/user-content'),
  uploadFile: jest.fn(),
}));

const mockAddItemButtonFormProps = jest.fn();

jest.mock('../../../../AddItemButton', () => {
  const AddItemButton = ({ formProps, label, ...otherProps }) => mockAddItemButtonFormProps(formProps) ?? <button
    onClick={() => formProps.onSaveSuccess({ data: { data: { id: 'new-event' } } })}
    type="button"
    {...otherProps}
    >
    {label}
  </button>;

  return AddItemButton;
});

const LocationDisplay = () => <div data-testid="test-location">{useLocation().pathname}</div>;

// Navigates the same way the footer buttons do: through a pending navigation
// held by the navigation context until the blocker lets it through.
const NavigateAwayButton = ({ to }) => {
  const navigate = useNavigate();

  return <button onClick={() => navigate(to)} type="button">Leave the leg</button>;
};

const ADD_EVENT_BUTTON_LABEL = 'Report an event on this patrol leg';

describe('SideBar - PatrolsManager - LegManager - LegOverview', () => {
  const map = createMapMock();
  const patrol = multiLegPatrol;
  const endedPatrolSegment = patrol.patrol_segments[0];
  const activePatrolSegment = patrol.patrol_segments[1];

  let reduxStore, store;
  beforeEach(() => {
    jest.spyOn(toast, 'error').mockImplementation(() => {});
    jest.spyOn(toast, 'warn').mockImplementation(() => {});

    addEventToPatrol.mockImplementation(() => () => Promise.resolve());
    fetchDefaultPatrolSegmentTypeSchema.mockImplementation(() => () => {});
    fetchEvent.mockImplementation(() => () => Promise.resolve());
    fetchPatrolTypeSchema.mockImplementation(() => () => {});
    fetchPatrol.mockImplementation(() => () => Promise.resolve());
    updatePatrol.mockImplementation(() => () => Promise.resolve());
    attachPatrolFile.mockImplementation(() => Promise.resolve());
    uploadFile.mockImplementation((file) => () => `upload-${file.name}`);

    store = {
      data: {
        eventFilter: { filter: { date_range: { lower: '2020-01-01T06:00:00.000Z' } } },
        eventStore: {},
        eventCategories: {},
        eventTypes: [],
        patrolSchemas: {},
        patrolTypes,
        subjectStore: {},
        tracks: {},
        user: { permissions: { [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.UPDATE] } },
        userContent: {},
      },
      view: {
        coordinateReferenceSystems: { storedSystems: [] },
        patrolTrackState: { hiddenSubjects: {}, pinned: [], visible: [] },
        systemConfig: { [SYSTEM_CONFIG_FLAGS.EVENTS]: true },
        timeSliderState: { active: false },
        trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        userPreferences: { gpsFormat: GPS_FORMATS.DEG },
      },
    };
  });

  const renderLegOverview = ({ legId = endedPatrolSegment.id, ...props } = {}) => {
    reduxStore = mockStore(() => store);

    return render(
      <Provider store={reduxStore}>
        <MapContext.Provider value={map}>
          <Routes>
            <Route element={<LegOverview patrol={patrol} {...props} />} path="/patrols/:patrolId/legs/:legId" />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${legId}`] }
    );
  };

  const pickAttachment = (fileName) => userEvent.upload(
    screen.getByTestId('addAttachmentButton'),
    new File(['file contents'], fileName, { type: 'application/pdf' })
  );

  const setUploadStatus = (uploadId, status) => act(() => {
    store = {
      ...store,
      data: { ...store.data, userContent: { ...store.data.userContent, [uploadId]: { status, uploadId } } },
    };
    reduxStore.dispatch({ type: 'TEST_UPLOAD_STATUS_CHANGED' });
  });

  test('shows the header, the plan, the activity and the footer of the leg', () => {
    renderLegOverview();

    expect(screen.getByRole('heading', { level: 2, name: 'Leg 1' })).toBeInTheDocument();
    expect(screen.getByText('Team Lead')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Activity' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toBeInTheDocument();
  });

  test('does not offer to edit a leg the mobile app is still running', () => {
    renderLegOverview({
      legId: activePatrolSegment.id,
      patrol: { ...patrol, provenance: 'mobile' },
    });

    expect(screen.getByText('Mobile')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  test('offers to edit a leg the mobile app has already finished', () => {
    renderLegOverview({ patrol: { ...patrol, provenance: 'mobile' } });

    expect(screen.getByText('Mobile')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toBeInTheDocument();
  });

  test('numbers a leg by its place among the legs, skipping the pauses between them', () => {
    const pause = { ...endedPatrolSegment, id: 'pause-1', is_pause: true };

    renderLegOverview({
      legId: activePatrolSegment.id,
      patrol: { ...patrol, patrol_segments: [endedPatrolSegment, pause, activePatrolSegment] },
    });

    expect(screen.getByRole('heading', { level: 2, name: 'Leg 2' })).toBeInTheDocument();
  });

  test('redirects to the patrol when the leg is not one of its own', async () => {
    renderLegOverview({ legId: 'not-a-leg-of-this-patrol' });

    expect(await screen.findByTestId('test-location')).toHaveTextContent(`/patrols/${patrol.id}`);
  });

  test('lists only the events of the leg', () => {
    const legEvent = { id: 'leg-1-event', time: '2026-04-13T01:30:00.000-07:00', title: 'Leg 1 event' };
    const otherLegEvent = { id: 'leg-2-event', time: '2026-04-13T02:30:00.000-07:00', title: 'Leg 2 event' };

    store.data.eventStore = { [legEvent.id]: legEvent, [otherLegEvent.id]: otherLegEvent };

    renderLegOverview({
      patrol: {
        ...patrol,
        patrol_segments: [
          { ...endedPatrolSegment, events: [legEvent] },
          { ...patrol.patrol_segments[1], events: [otherLegEvent] },
        ],
      },
    });

    expect(screen.getByTestId(`activitySection-collapse-${legEvent.id}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`activitySection-collapse-${otherLegEvent.id}`)).not.toBeInTheDocument();
  });

  test('lists only the notes written while the leg ran', () => {
    const legNote = { id: 'note-1', text: 'Written during leg 1', updated_at: '2026-04-13T01:30:00.000-07:00' };
    const laterNote = { id: 'note-2', text: 'Written during leg 2', updated_at: '2026-04-13T02:30:00.000-07:00' };

    renderLegOverview({ patrol: { ...patrol, notes: [legNote, laterNote] } });

    expect(screen.getByTestId(`activitySection-noteTitle-${legNote.id}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`activitySection-noteTitle-${laterNote.id}`)).not.toBeInTheDocument();
  });

  test('shows the elapsed times of the leg', () => {
    renderLegOverview();

    expect(screen.getByText('Duration').nextElementSibling).toHaveTextContent('1h');
  });

  test('does not let a leg that has ended take notes, attachments or events', () => {
    renderLegOverview();

    expect(screen.getByTestId('addNoteButton')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add an attachment' })).toBeDisabled();
    expect(screen.getByRole('button', { name: ADD_EVENT_BUTTON_LABEL })).toBeDisabled();
  });

  test('lets a leg under way take notes, attachments and events', () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    expect(screen.getByTestId('addNoteButton')).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add an attachment' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: ADD_EVENT_BUTTON_LABEL })).not.toBeDisabled();
  });

  test('stages a note and saves it onto the patrol', async () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByRole('textbox'), 'A new note');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updatePatrol).toHaveBeenCalledWith({
      id: patrol.id,
      notes: [{ text: 'A new note' }],
    }));
  });

  test('starts uploading an attachment as soon as the user picks it', async () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    await pickAttachment('file.pdf');

    expect(uploadFile).toHaveBeenCalledWith(expect.objectContaining({ name: 'file.pdf' }), null, expect.any(String));
  });

  test('disables saving while an attachment is uploading', async () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    await pickAttachment('file.pdf');
    setUploadStatus('upload-file.pdf', 'in_progress');

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    setUploadStatus('upload-file.pdf', 'complete');

    expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled();
  });

  test('attaches the uploaded attachments to the patrol by their upload id, leaving out the failed ones', async () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    await pickAttachment('uploaded.pdf');
    await pickAttachment('failed.pdf');
    setUploadStatus('upload-uploaded.pdf', 'complete');
    setUploadStatus('upload-failed.pdf', 'failed');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(attachPatrolFile).toHaveBeenCalledWith(patrol.id, 'upload-uploaded.pdf'));
    expect(attachPatrolFile).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText('failed.pdf')).toBeNull());
  });

  test('keeps the user on the leg until the uploads finish when they save on the way out', async () => {
    render(
      <Provider store={mockStore(() => store)}>
        <MapContext.Provider value={map}>
          <NavigateAwayButton to={`/patrols/${patrol.id}`} />

          <Routes>
            <Route element={<LegOverview patrol={patrol} />} path="/patrols/:patrolId/legs/:legId" />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${activePatrolSegment.id}`] }
    );

    store.data.userContent = { 'upload-file.pdf': { status: 'in_progress', uploadId: 'upload-file.pdf' } };
    await pickAttachment('file.pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Leave the leg' }));
    await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

    expect(toast.warn).toHaveBeenCalledWith('Wait for the attachments to finish uploading, then save.');
    expect(attachPatrolFile).not.toHaveBeenCalled();
    expect(screen.queryByTestId('test-location')).not.toBeInTheDocument();
  });

  test('lets the user discard their changes on the way out while an attachment is uploading', async () => {
    render(
      <Provider store={mockStore(() => store)}>
        <MapContext.Provider value={map}>
          <NavigateAwayButton to={`/patrols/${patrol.id}`} />

          <Routes>
            <Route element={<LegOverview patrol={patrol} />} path="/patrols/:patrolId/legs/:legId" />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${activePatrolSegment.id}`] }
    );

    store.data.userContent = { 'upload-file.pdf': { status: 'in_progress', uploadId: 'upload-file.pdf' } };
    await pickAttachment('file.pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Leave the leg' }));
    await userEvent.click(await screen.findByText('Discard'));

    expect(await screen.findByTestId('test-location')).toBeInTheDocument();
  });

  test('does not carry what the user staged on one leg over to the next', async () => {
    render(
      <Provider store={mockStore(store)}>
        <MapContext.Provider value={map}>
          <Link to={`/patrols/${patrol.id}/legs/${endedPatrolSegment.id}`}>Go to the other leg</Link>

          <Routes>
            <Route element={<LegOverview patrol={patrol} />} path="/patrols/:patrolId/legs/:legId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${activePatrolSegment.id}`] }
    );

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByRole('textbox'), 'A new note');

    expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled();

    await userEvent.click(screen.getByRole('link', { name: 'Go to the other leg' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Leg 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  test('keeps the staged note and stays on the leg when the save fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Save error')));

    renderLegOverview({ legId: activePatrolSegment.id });

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByRole('textbox'), 'A new note');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled());
    expect(screen.getByTestId('activitySection-noteTextArea-A new note')).toBeInTheDocument();
  });

  test('keeps the staged note and stays on the leg when the save on the way out fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Save error')));

    render(
      <Provider store={mockStore(store)}>
        <MapContext.Provider value={map}>
          <NavigateAwayButton to={`/patrols/${patrol.id}`} />

          <Routes>
            <Route element={<LegOverview patrol={patrol} />} path="/patrols/:patrolId/legs/:legId" />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${activePatrolSegment.id}`] }
    );

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByRole('textbox'), 'A new note');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await userEvent.click(screen.getByRole('button', { name: 'Leave the leg' }));
    await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

    await waitFor(() => expect(updatePatrol).toHaveBeenCalled());

    expect(screen.queryByTestId('test-location')).not.toBeInTheDocument();
    expect(screen.getByTestId('activitySection-noteTextArea-A new note')).toBeInTheDocument();
  });

  test('stays on the leg with the file staged, warning about it, when it could not be attached on the way out', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    attachPatrolFile.mockImplementation(() => Promise.reject(new Error('Attach error')));

    render(
      <Provider store={mockStore(() => store)}>
        <MapContext.Provider value={map}>
          <NavigateAwayButton to={`/patrols/${patrol.id}`} />

          <Routes>
            <Route element={<LegOverview patrol={patrol} />} path="/patrols/:patrolId/legs/:legId" />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${activePatrolSegment.id}`] }
    );

    store.data.userContent = { 'upload-file.pdf': { status: 'complete', uploadId: 'upload-file.pdf' } };
    await pickAttachment('file.pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Leave the leg' }));
    await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith('Some attachments could not be uploaded. Please try again.');
    expect(attachPatrolFile).toHaveBeenCalledWith(patrol.id, 'upload-file.pdf');
    expect(screen.queryByTestId('test-location')).not.toBeInTheDocument();
    expect(screen.getByText('file.pdf')).toBeInTheDocument();
  });

  test('reports the save error and stays on the leg when the notes and an attachment both fail', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    attachPatrolFile.mockImplementation(() => Promise.reject(new Error('Attach error')));
    updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Save error')));

    renderLegOverview({ legId: activePatrolSegment.id });

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByRole('textbox'), 'A new note');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    store.data.userContent = { 'upload-file.pdf': { status: 'complete', uploadId: 'upload-file.pdf' } };
    await pickAttachment('file.pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The patrol leg could not be saved. Please try again.'));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('activitySection-noteTextArea-A new note')).toBeInTheDocument();
  });

  test('keeps a leg that goes away from under a staged note on screen', async () => {
    const { rerender } = render(
      <Provider store={mockStore(store)}>
        <MapContext.Provider value={map}>
          <Routes>
            <Route element={<LegOverview patrol={patrol} />} path="/patrols/:patrolId/legs/:legId" />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>,
      { initialEntries: [`/patrols/${patrol.id}/legs/${activePatrolSegment.id}`] }
    );

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByRole('textbox'), 'A new note');

    rerender(
      <Provider store={mockStore(store)}>
        <MapContext.Provider value={map}>
          <Routes>
            <Route
              element={<LegOverview patrol={{ ...patrol, patrol_segments: [endedPatrolSegment] }} />}
              path="/patrols/:patrolId/legs/:legId"
            />

            <Route element={<LocationDisplay />} path="/patrols/:patrolId" />
          </Routes>
        </MapContext.Provider>
      </Provider>
    );

    expect(screen.queryByTestId('test-location')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Leg 2' })).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('A new note');
  });

  test('marks the end of a leg with how long it ran', () => {
    const endedLeg = {
      ...endedPatrolSegment,
      time_range: { end_time: '2026-04-13T03:30:00.000-07:00', start_time: '2026-04-13T01:00:00.000-07:00' },
    };

    renderLegOverview({ patrol: { ...patrol, patrol_segments: [endedLeg, activePatrolSegment] } });

    expect(screen.getByText('Leg 1 ended after 2 hours 30 minutes')).toBeInTheDocument();
    expect(screen.getByText('Leg 1 started')).toBeInTheDocument();
  });

  test('names a pause after the pauses of its patrol', () => {
    const pause = {
      ...activePatrolSegment,
      id: 'pause-1',
      is_pause: true,
      time_range: { end_time: '2026-04-13T03:00:00.000-07:00', start_time: '2026-04-13T02:00:00.000-07:00' },
    };

    renderLegOverview({
      legId: pause.id,
      patrol: { ...patrol, patrol_segments: [endedPatrolSegment, pause] },
    });

    expect(screen.getByRole('heading', { level: 2, name: 'Pause 1' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pause' })).toBeInTheDocument();
  });

  test('keeps the activity of a pause but none of the stats a leg that ran reports', () => {
    const pause = { ...activePatrolSegment, id: 'pause-1', is_pause: true };

    renderLegOverview({
      legId: pause.id,
      patrol: { ...patrol, patrol_segments: [endedPatrolSegment, pause] },
    });

    expect(screen.getByRole('heading', { level: 2, name: 'Activity' })).toBeInTheDocument();
    expect(screen.queryByText('Duration')).not.toBeInTheDocument();
    expect(screen.queryByText('Paused Time')).not.toBeInTheDocument();
    expect(screen.queryByText('Active Time')).not.toBeInTheDocument();
    expect(screen.queryByText('Distance')).not.toBeInTheDocument();
    expect(screen.queryByText('Events')).not.toBeInTheDocument();
  });

  test('shows nothing but the times and locations of a pause', () => {
    const pause = { ...activePatrolSegment, id: 'pause-1', is_pause: true };

    renderLegOverview({
      legId: pause.id,
      patrol: { ...patrol, patrol_segments: [endedPatrolSegment, pause] },
    });

    expect(screen.getByText('Start')).toBeInTheDocument();
    expect(screen.getByText('End')).toBeInTheDocument();
    expect(screen.queryByText('Team Lead')).not.toBeInTheDocument();
    expect(screen.queryByText('Team Members')).not.toBeInTheDocument();
    expect(screen.queryByText('Assets')).not.toBeInTheDocument();
  });

  test('lets a pause the patrol is sitting on take notes, attachments and events', () => {
    const pause = { ...activePatrolSegment, id: 'pause-1', is_pause: true };

    renderLegOverview({
      legId: pause.id,
      patrol: { ...patrol, patrol_segments: [endedPatrolSegment, pause] },
    });

    expect(screen.getByTestId('addNoteButton')).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add an attachment' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: ADD_EVENT_BUTTON_LABEL })).not.toBeDisabled();
  });

  test('links a new event to the leg it was reported on', async () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    await userEvent.click(screen.getByRole('button', { name: ADD_EVENT_BUTTON_LABEL }));

    await waitFor(() => expect(addEventToPatrol)
      .toHaveBeenCalledWith('new-event', patrol.id, activePatrolSegment.id));
  });

  test('gives the event it adds the crumbs back to this leg', () => {
    renderLegOverview({ legId: activePatrolSegment.id });

    expect(mockAddItemButtonFormProps.mock.calls.at(-1)[0].parentCrumbs).toEqual([
      { label: 'Patrols', to: '/patrols' },
      { label: patrol.title, to: `/patrols/${patrol.id}` },
      { label: 'Leg 2', to: `/patrols/${patrol.id}/legs/${activePatrolSegment.id}` },
    ]);
  });

  test('warns the user when a new event could not be linked to the leg', async () => {
    addEventToPatrol.mockImplementation(() => () => Promise.reject(new Error('link error')));

    renderLegOverview({ legId: activePatrolSegment.id });

    await userEvent.click(screen.getByRole('button', { name: ADD_EVENT_BUTTON_LABEL }));

    await waitFor(() => expect(toast.error)
      .toHaveBeenCalledWith('The event was saved but could not be added to this patrol leg.'));
  });
});
