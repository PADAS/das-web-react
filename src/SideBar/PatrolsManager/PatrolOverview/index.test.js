import { useContext } from 'react';
import { CanceledError } from 'axios';
import { Provider } from 'react-redux';
import ReactGA4 from 'react-ga4';
import { toast } from 'react-toastify';
import { Route, Routes, useLocation, useNavigate as useRouterNavigate, useParams } from 'react-router';
import userEvent from '@testing-library/user-event';

import { act, render, screen, waitFor } from '../../../test-utils';
import { ABORT_CONTROLLERS, uploadFile } from '../../../ducks/user-content';
import AddItemButton from '../../../AddItemButton';
import { addEventToPatrol } from '../../../ducks/events';
import { attachPatrolFile, fetchPatrol, updatePatrol } from '../../../ducks/patrols';
import { GA4_MAX_ACTION_LENGTH } from '../../../__test-helpers/analytics';
import { mockStore } from '../../../__test-helpers/MockStore';
import { NavigationContext } from '../../../NavigationContextProvider';
import { PATROL_OVERVIEW_CATEGORY } from '../../../utils/analytics';
import patrolTypes from '../../../__test-helpers/fixtures/patrol-types';
import patrols from '../../../__test-helpers/fixtures/patrols';
import { PERMISSION_KEYS, PERMISSIONS, SYSTEM_CONFIG_FLAGS } from '../../../constants';
import * as trackUtils from '../../../utils/tracks';
import { TRACK_LENGTH_ORIGINS } from '../../../ducks/tracks';
import useNavigate from '../../../hooks/useNavigate';

import PatrolOverview from './';

const LocationDisplay = () => <div data-testid="test-location">{useLocation().pathname}</div>;

// Navigates the same way the footer add event button does: through a pending
// navigation held by the navigation context until the blocker lets it through.
const NavigateAwayButton = () => {
  const navigate = useNavigate();

  return <button onClick={() => navigate('/events/new')} type="button">Navigate away</button>;
};

jest.mock('../../../AddItemButton', () => jest.fn());

jest.mock('react-ga4', () => ({ __esModule: true, default: { event: jest.fn() } }));

jest.mock('../../../ducks/patrols', () => ({
  ...jest.requireActual('../../../ducks/patrols'),
  attachPatrolFile: jest.fn(),
  fetchPatrol: jest.fn(),
  updatePatrol: jest.fn(),
}));

jest.mock('../../../ducks/user-content', () => ({
  ...jest.requireActual('../../../ducks/user-content'),
  uploadFile: jest.fn(),
}));

jest.mock('../../../ducks/events', () => ({
  ...jest.requireActual('../../../ducks/events'),
  addEventToPatrol: jest.fn(),
}));

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: jest.fn(),
}));

describe('SideBar - PatrolsManager - PatrolOverview', () => {
  const patrolWithoutLeader = patrols[0];
  const patrolWithLeader = patrols[1];
  const patrolWithNotes = {
    ...patrols[0],
    notes: [
      { id: 'note1', text: 'First note', updates: [{ time: '2021-10-06T00:39:35.986902+00:00' }] },
      { id: 'note2', text: 'Second note', updates: [{ time: '2021-10-06T00:39:35.986902+00:00' }] },
    ],
  };

  let addItemButtonMock;
  let reduxStore;
  let store;
  beforeEach(() => {
    jest.clearAllMocks();

    addItemButtonMock = jest.fn(() => <button data-testid="addEventButton" type="button" />);
    AddItemButton.mockImplementation(addItemButtonMock);

    addEventToPatrol.mockImplementation(() => () => Promise.resolve());
    fetchPatrol.mockImplementation(() => () => Promise.resolve());
    updatePatrol.mockImplementation(() => () => Promise.resolve());
    attachPatrolFile.mockResolvedValue({});
    uploadFile.mockImplementation((file) => () => {
      const uploadId = `upload-${file.name}`;
      store.data.userContent = { ...store.data.userContent, [uploadId]: { status: 'complete', uploadId } };

      return uploadId;
    });
    jest.spyOn(toast, 'error').mockImplementation(() => {});
    jest.spyOn(toast, 'warn').mockImplementation(() => {});
    jest.spyOn(trackUtils, 'fetchTracksIfNecessary').mockImplementation(() => Promise.resolve({}));

    store = {
      data: {
        eventFilter: { filter: { date_range: { lower: '2020-01-01T06:00:00.000Z' } } },
        patrolStore: {},
        patrolTypes,
        subjectStore: {},
        tracks: {},
        user: { permissions: { [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.UPDATE] } },
        userContent: {},
      },
      view: {
        patrolTrackState: {
          hiddenSubjects: {},
          pinned: [],
          visible: [],
        },
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
        },
        timeSliderState: {
          active: false,
        },
        trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
      },
    };
  });

  afterEach(() => {
    ABORT_CONTROLLERS.clear();
    jest.restoreAllMocks();
  });

  const renderPatrolOverview = async (
    patrolId,
    { withLocationDisplay = false, withNavigateAwayButton = false } = {}
  ) => {
    useParams.mockReturnValue({ patrolId });
    reduxStore = mockStore(() => store);

    const renderResult = render(
      <Provider store={reduxStore}>
        <PatrolOverview />

        {withLocationDisplay && <LocationDisplay />}

        {withNavigateAwayButton && <NavigateAwayButton />}
      </Provider>,
      { initialEntries: [`/patrols/${patrolId}`] }
    );

    // The overview only renders the patrol once its detail request settles.
    await act(async () => {});

    return renderResult;
  };

  test('fetches the patrol if it is not in the store', async () => {
    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(fetchPatrol).toHaveBeenCalledWith(patrolWithoutLeader.id);
  });

  test('sends the user back to the feed when the patrol it is asked for is gone', async () => {
    fetchPatrol.mockImplementation(() => () => Promise.reject(
      Object.assign(new Error('Not found'), { response: { status: 404 } })
    ));

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    await waitFor(() => {
      expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
    });
  });

  test('sends the user back to the feed when the patrol fetch fails for any other reason', async () => {
    fetchPatrol.mockImplementation(() => () => Promise.reject(new Error('Network error')));

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    await waitFor(() => {
      expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
    });
  });

  test('fetches the patrol even when the store already lists it, since the feed leaves out its detail', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(fetchPatrol).toHaveBeenCalledWith(patrolWithoutLeader.id);
  });

  test('fetches the patrol leg tracks if necessary', async () => {
    store.data.patrolStore[patrolWithLeader.id] = patrolWithLeader;

    await renderPatrolOverview(patrolWithLeader.id);

    const segment = patrolWithLeader.patrol_segments[0];

    expect(trackUtils.fetchTracksIfNecessary).toHaveBeenCalledWith(
      [segment.leader.id],
      {
        optionalDateBoundaries: {
          since: segment.time_range.start_time,
          until: segment.time_range.end_time,
        },
      },
    );
  });

  test('shows a loader if the patrol is not in the store', async () => {
    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
    expect(screen.queryByTestId('patrolOverview-title')).not.toBeInTheDocument();
  });

  describe('opened by a navigation that just fetched the patrol', () => {
    const Navigator = () => {
      const navigate = useNavigate();
      const routerNavigate = useRouterNavigate();

      const { navigationData } = useContext(NavigationContext);

      const openFetchedPatrol = () => navigate(
        `/patrols/${patrolWithLeader.id}`,
        undefined,
        { fetchedPatrolId: patrolWithLeader.id }
      );

      return <>
        <button onClick={openFetchedPatrol} type="button">
          Open fetched patrol
        </button>

        <button onClick={() => routerNavigate('/patrols')} type="button">Open feed</button>

        <button onClick={() => routerNavigate(-1)} type="button">Go back</button>

        <p data-testid="navigator-navigationData">{JSON.stringify(navigationData)}</p>
      </>;
    };

    const renderRoutes = async (initialPatrolId) => {
      useParams.mockImplementation(jest.requireActual('react-router').useParams);

      render(<Provider store={mockStore(store)}>
        <Routes>
          <Route element={<PatrolOverview />} path="/patrols/:patrolId" />

          <Route element={null} path="*" />
        </Routes>

        <LocationDisplay />

        <Navigator />
      </Provider>, { initialEntries: [initialPatrolId ? `/patrols/${initialPatrolId}` : '/'] });
      await act(async () => {});
    };

    beforeEach(() => {
      store.data.patrolStore[patrolWithLeader.id] = patrolWithLeader;
    });

    test('shows the patrol without fetching it again', async () => {
      await renderRoutes();

      await userEvent.click(screen.getByRole('button', { name: 'Open fetched patrol' }));

      expect(fetchPatrol).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.getByTestId('patrolOverview-title')).toBeInTheDocument();
    });

    test('clears the fetched patrol once a navigation hands it to the patrol already open', async () => {
      await renderRoutes(patrolWithLeader.id);

      await userEvent.click(screen.getByRole('button', { name: 'Open fetched patrol' }));

      expect(screen.getByTestId('navigator-navigationData')).not.toHaveTextContent('fetchedPatrolId');
    });

    test('fetches the patrol again when history returns to it', async () => {
      await renderRoutes();

      await userEvent.click(screen.getByRole('button', { name: 'Open fetched patrol' }));
      await userEvent.click(screen.getByRole('button', { name: 'Open feed' }));
      await userEvent.click(screen.getByRole('button', { name: 'Go back' }));

      expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithLeader.id}`);
      expect(fetchPatrol).toHaveBeenCalledWith(patrolWithLeader.id);
    });

    test('shows it while another patrol is still loading, and stays when that one fails', async () => {
      let rejectFirstPatrol;
      fetchPatrol.mockImplementation(() => () => new Promise((resolve, reject) => {
        rejectFirstPatrol = reject;
      }));
      await renderRoutes(patrolWithoutLeader.id);

      await userEvent.click(screen.getByRole('button', { name: 'Open fetched patrol' }));
      await act(async () => rejectFirstPatrol(Object.assign(new Error('Not found'), { response: { status: 404 } })));

      expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithLeader.id}`);
      expect(screen.getByTestId('patrolOverview-title')).toBeInTheDocument();
    });

    test('keeps showing it when another patrol that was still loading arrives', async () => {
      let resolveFirstPatrol;
      fetchPatrol.mockImplementation(() => () => new Promise((resolve) => {
        resolveFirstPatrol = resolve;
      }));
      await renderRoutes(patrolWithoutLeader.id);

      await userEvent.click(screen.getByRole('button', { name: 'Open fetched patrol' }));
      await act(async () => resolveFirstPatrol({ data: { data: patrolWithoutLeader } }));

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.getByTestId('patrolOverview-title')).toBeInTheDocument();
    });
  });

  test('shows a loader until the patrol detail arrives, even when the store already lists the patrol', async () => {
    fetchPatrol.mockImplementation(() => () => new Promise(() => {}));
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
    expect(screen.queryByTestId('patrolOverview-title')).not.toBeInTheDocument();
  });

  test('does not send the user back to the feed when the patrol fetch is cancelled', async () => {
    fetchPatrol.mockImplementation(() => () => Promise.reject(new CanceledError()));

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithoutLeader.id}`);
  });

  test('does not send the user back to the feed when the patrol fetch fails after leaving the patrol', async () => {
    let rejectPatrolFetch;
    fetchPatrol.mockImplementation(() => () => new Promise((_, reject) => {
      rejectPatrolFetch = reject;
    }));

    const { rerender } = await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    rerender(<Provider store={mockStore(store)}><LocationDisplay /></Provider>);

    await act(async () => {
      rejectPatrolFetch(new Error('Network error'));
    });

    expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithoutLeader.id}`);
  });

  test('shows the header', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(screen.getByTestId('patrolOverview-title')).toHaveValue(patrolWithoutLeader.title);
  });

  test('shows the tabs', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(screen.getByTestId('patrolOverview-overviewTab')).toBeInTheDocument();
    expect(screen.getByTestId('patrolOverview-historyTab')).toBeInTheDocument();
  });

  test('switches to the history tab when it is selected', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const historyTab = screen.getByRole('tab', { name: 'History' });

    expect(historyTab).toHaveAttribute('aria-selected', 'false');

    await userEvent.click(historyTab);

    expect(historyTab).toHaveAttribute('aria-selected', 'true');
  });

  test('tracks the tab the user selects', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    await userEvent.click(screen.getByRole('tab', { name: 'History' }));

    expect(ReactGA4.event).toHaveBeenCalledWith({
      action: 'Click a tab in patrol overview',
      category: PATROL_OVERVIEW_CATEGORY,
      label: 'History',
    });
    ReactGA4.event.mock.calls.forEach(([{ action }]) => {
      expect(action.length).toBeLessThanOrEqual(GA4_MAX_ACTION_LENGTH);
    });
  });

  test('shows the footer', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(screen.getByText('Save')).toBeInTheDocument();
  });

  test('adds a new note when clicking the footer note button', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    expect(screen.queryByTestId('note-icon')).not.toBeInTheDocument();

    await userEvent.click(await screen.findByTestId('addNoteButton'));

    expect(await screen.findAllByTestId('note-icon')).toHaveLength(1);
  });

  test('disables the note button while there is an unsaved note', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const addNoteButton = await screen.findByTestId('addNoteButton');

    expect(addNoteButton).toBeEnabled();

    await userEvent.click(addNoteButton);

    expect(addNoteButton).toBeDisabled();
    expect(await screen.findAllByTestId('note-icon')).toHaveLength(1);
  });

  test('re-enables the note button once the unsaved note is saved', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const addNoteButton = await screen.findByTestId('addNoteButton');
    await userEvent.click(addNoteButton);

    await userEvent.type(await screen.findByTestId('activitySection-noteTextArea-'), 'a note');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(addNoteButton).toBeEnabled();
  });

  test('deletes a pending note', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    await userEvent.click(await screen.findByTestId('addNoteButton'));
    await userEvent.click(await screen.findByTestId('activitySection-deleteIcon-'));

    expect(screen.queryByTestId('note-icon')).not.toBeInTheDocument();
  });

  test('reverts a note to its saved text when editing is cancelled, leaving other notes untouched', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    await userEvent.click(await screen.findByTestId('addNoteButton'));
    await userEvent.type(screen.getByTestId('activitySection-noteTextArea-'), 'first note');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-first note'));

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByTestId('activitySection-noteTextArea-'), 'second note');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-second note'));

    await userEvent.click(screen.getByTestId('activitySection-editIcon-first note'));

    const textarea = screen.getByTestId('activitySection-noteTextArea-first note');
    await userEvent.clear(textarea);
    await userEvent.type(textarea, 'first note edited');

    await userEvent.click(screen.getByTestId('activitySection-noteCancel-first note edited'));

    expect(textarea).toHaveValue('first note');
    expect(screen.getByTestId('activitySection-noteTitle-second note')).toBeInTheDocument();
  });

  test('keeps other pending notes intact when marking one note as done', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    await userEvent.click(await screen.findByTestId('addNoteButton'));
    await userEvent.type(screen.getByTestId('activitySection-noteTextArea-'), 'first note');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-first note'));

    await userEvent.click(screen.getByTestId('addNoteButton'));
    await userEvent.type(screen.getByTestId('activitySection-noteTextArea-'), 'second note');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-second note'));

    expect(screen.getByTestId('activitySection-noteTitle-first note')).toBeInTheDocument();
    expect(screen.getByTestId('activitySection-noteTitle-second note')).toBeInTheDocument();
  });

  const rerenderWithStore = (rerender) => rerender(
    <Provider store={mockStore(store)}>
      <PatrolOverview />
    </Provider>
  );

  const renderPatrolWithNotes = () => {
    store.data.patrolStore[patrolWithNotes.id] = patrolWithNotes;

    return renderPatrolOverview(patrolWithNotes.id, { withLocationDisplay: true });
  };

  const editFirstNote = async (text) => {
    await userEvent.click(await screen.findByTestId('activitySection-editIcon-note1'));

    const textarea = screen.getByTestId('activitySection-noteTextArea-note1');
    await userEvent.clear(textarea);
    await userEvent.type(textarea, text);

    return textarea;
  };

  test('shows the notes the patrol was saved with', async () => {
    await renderPatrolWithNotes();

    expect((await screen.findByTestId('activitySection-noteTextArea-note1'))).toHaveValue('First note');
    expect(screen.getByTestId('activitySection-noteTextArea-note2')).toHaveValue('Second note');
  });

  test('user can edit an existing note', async () => {
    await renderPatrolWithNotes();

    const textarea = await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    expect(textarea).toHaveValue('First note edited');
    expect(screen.getByTestId('activitySection-noteTitle-note1')).toHaveTextContent('First note edited');
    expect(screen.getByTestId('activitySection-noteTextArea-note2')).toHaveValue('Second note');
  });

  test('marks an existing note as unsaved while its text differs from the one it was saved with', async () => {
    await renderPatrolWithNotes();

    await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    expect(screen.getByTestId('activitySection-noteTitle-note1')).toHaveClass('unsaved');
    expect(screen.getByTestId('activitySection-noteTitle-note2')).not.toHaveClass('unsaved');
  });

  test('stops marking an existing note as unsaved once it is typed back to its saved text', async () => {
    await renderPatrolWithNotes();

    await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    await editFirstNote('  First note  ');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    expect(screen.getByTestId('activitySection-noteTitle-note1')).not.toHaveClass('unsaved');
  });

  test('trims the text of an existing note when it is saved', async () => {
    await renderPatrolWithNotes();

    const textarea = await editFirstNote('  First note edited  ');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    expect(textarea).toHaveValue('First note edited');
  });

  test('reverts an existing note to its saved text when the edition is cancelled', async () => {
    await renderPatrolWithNotes();

    const textarea = await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteCancel-note1'));

    expect(textarea).toHaveValue('First note');
  });

  test('reverts an existing note to its saved text when it is collapsed mid edition', async () => {
    await renderPatrolWithNotes();

    const textarea = await editFirstNote('First note edited');
    await userEvent.click(screen.getByRole('button', { name: 'Collapse note' }));

    expect(textarea).toHaveValue('First note');
  });

  test('leaves an existing note untouched when its edition is cancelled without any change', async () => {
    await renderPatrolWithNotes();

    await userEvent.click(await screen.findByTestId('activitySection-editIcon-note1'));
    await userEvent.click(screen.getByTestId('activitySection-noteCancel-note1'));

    expect(screen.getByTestId('activitySection-noteTextArea-note1')).toHaveValue('First note');

    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
  });

  test('keeps an edited existing note when a later edition is cancelled', async () => {
    await renderPatrolWithNotes();

    const textarea = await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    await editFirstNote('Something else entirely');
    await userEvent.click(screen.getByTestId('activitySection-noteCancel-note1'));

    expect(textarea).toHaveValue('First note edited');
  });

  test('does not allow saving an existing note that has not changed since the last edition', async () => {
    await renderPatrolWithNotes();

    await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    await userEvent.click(screen.getByTestId('activitySection-editIcon-note1'));

    expect(screen.getByTestId('activitySection-noteDone-note1')).toBeDisabled();
  });

  test('does not allow emptying an existing note', async () => {
    await renderPatrolWithNotes();

    await userEvent.click(await screen.findByTestId('activitySection-editIcon-note1'));
    await userEvent.clear(screen.getByTestId('activitySection-noteTextArea-note1'));

    expect(screen.getByTestId('activitySection-noteDone-note1')).toBeDisabled();
  });

  test('warns about unsaved changes when an existing note was edited', async () => {
    await renderPatrolWithNotes();

    await editFirstNote('First note edited');
    await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));

    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    expect((await screen.findByText('Unsaved Changes'))).toBeInTheDocument();
  });

  test('stops warning about unsaved changes once an existing note is typed back to its saved text', async () => {
    await renderPatrolWithNotes();

    await editFirstNote('First note edited');
    await editFirstNote('First note');

    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
    expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
  });

  test('adds a new attachment when uploading a file through the footer attachment button', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const fakeFile = new File(['file contents'], 'file.pdf', { type: 'application/pdf' });
    await userEvent.upload(await screen.findByTestId('addAttachmentButton'), fakeFile);

    expect(await screen.findByText('file.pdf')).toBeInTheDocument();
  });

  test('starts uploading an attachment as soon as the user picks it', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const fakeFile = new File(['file contents'], 'file.pdf', { type: 'application/pdf' });
    await userEvent.upload(await screen.findByTestId('addAttachmentButton'), fakeFile);

    expect(uploadFile).toHaveBeenCalledWith(fakeFile, null, expect.any(String));
  });

  test('stops the upload of a pending attachment when the user deletes it', async () => {
    const abortController = new AbortController();
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    await userEvent.upload(
      await screen.findByTestId('addAttachmentButton'),
      new File(['file contents'], 'file.pdf', { type: 'application/pdf' })
    );
    ABORT_CONTROLLERS.set('upload-file.pdf', abortController);
    await userEvent.click(screen.getByTestId('activitySection-trashCan-file.pdf'));

    expect(abortController.signal.aborted).toBe(true);
  });

  test('does not add a duplicate attachment with the same filename', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const fakeFile = new File(['file contents'], 'file.pdf', { type: 'application/pdf' });
    const attachmentButton = await screen.findByTestId('addAttachmentButton');

    await userEvent.upload(attachmentButton, fakeFile);
    await userEvent.upload(attachmentButton, fakeFile);

    expect(await screen.findAllByText('file.pdf')).toHaveLength(1);
  });

  test('deletes a pending attachment', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const fakeFile = new File(['file contents'], 'file.pdf', { type: 'application/pdf' });
    await userEvent.upload(await screen.findByTestId('addAttachmentButton'), fakeFile);

    expect(await screen.findByText('file.pdf')).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('activitySection-trashCan-file.pdf'));

    expect(screen.queryByText('file.pdf')).not.toBeInTheDocument();
  });

  test('wires the add event button to redirect back to this patrol on save', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const [props] = addItemButtonMock.mock.calls.at(-1);

    expect(props.hideAddPatrolTab).toBe(true);
    expect(props.formProps.isPatrolReport).toBe(true);
    expect(props.formProps.redirectTo).toEqual([{ pathname: `/patrols/${patrolWithoutLeader.id}` }]);
  });

  test('gives the event it adds the crumbs back to this patrol', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const [props] = addItemButtonMock.mock.calls.at(-1);

    expect(props.formProps.parentCrumbs).toEqual([
      { label: 'Patrols', to: '/patrols' },
      { label: screen.getByRole('textbox', { name: 'Patrol title' }).value, to: `/patrols/${patrolWithoutLeader.id}` },
    ]);
  });

  test('links a newly added event to the patrol', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const [props] = addItemButtonMock.mock.calls.at(-1);

    await props.formProps.onSaveSuccess([{ data: { data: { id: 'new-event-id' } } }]);

    expect(addEventToPatrol).toHaveBeenCalledWith('new-event-id', patrolWithoutLeader.id);
  });

  test('warns the user when a new event could not be linked to the patrol', async () => {
    addEventToPatrol.mockImplementation(() => () => Promise.reject(new Error('link error')));
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const [props] = addItemButtonMock.mock.calls.at(-1);

    await expect(props.formProps.onSaveSuccess([{ data: { data: { id: 'new-event-id' } } }])).resolves.toBeUndefined();

    expect(toast.error).toHaveBeenCalledWith('The event was saved but could not be added to this patrol.');
  });

  test('also accepts a single, non-array save result when linking a new event', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    const [props] = addItemButtonMock.mock.calls.at(-1);

    await props.formProps.onSaveSuccess({ data: { data: { id: 'new-event-id' } } });

    expect(addEventToPatrol).toHaveBeenCalledWith('new-event-id', patrolWithoutLeader.id);
  });

  test('shows the unsaved changes prompt and stays on the page if navigation is cancelled', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    expect(await screen.findByText('Unsaved Changes')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Go Back'));

    await waitFor(() => {
      expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithoutLeader.id}`);
  });

  test('does not prompt when navigating away without any unsaved changes', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
    expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
  });

  test('offers to go back, discard or save when navigating away with unsaved changes', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id);

    await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    expect(await screen.findByText('Unsaved Changes')).toBeInTheDocument();
    expect(screen.getByText(
      'There are unsaved changes. Would you like to go back, discard the changes, or save and continue?'
    )).toBeInTheDocument();
    expect(screen.getByText('Go Back')).toBeInTheDocument();
    expect(screen.getByText('Discard')).toBeInTheDocument();
    expect(screen.getByTestId('navigation-prompt-positive-continue-btn')).toBeInTheDocument();
  });

  test('discards unsaved changes and navigates away when confirmed', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    await userEvent.click(await screen.findByText('Discard'));

    await waitFor(() => {
      expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByTestId('test-location')).not.toHaveTextContent(patrolWithoutLeader.id);
    });
    expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
    expect(updatePatrol).not.toHaveBeenCalled();
  });

  test('saves the unsaved changes and navigates away when confirmed', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

    await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
    await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

    await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

    await waitFor(() => {
      expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByTestId('test-location')).not.toHaveTextContent(patrolWithoutLeader.id);
    });
    expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
    expect(updatePatrol).toHaveBeenCalledWith({
      id: patrolWithoutLeader.id,
      title: `${patrolWithoutLeader.title} edited`,
    });
  });

  test('resumes a navigation waiting on the prompt after saving the unsaved changes', async () => {
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true, withNavigateAwayButton: true });

    await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
    await userEvent.click(screen.getByRole('button', { name: 'Navigate away' }));

    await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('test-location')).toHaveTextContent('/events/new');
    });
    expect(updatePatrol).toHaveBeenCalledWith({
      id: patrolWithoutLeader.id,
      title: `${patrolWithoutLeader.title} edited`,
    });
  });

  test('stays on the patrol with its edits and reports the error when the save on the way out fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Save error')));
    store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

    await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true, withNavigateAwayButton: true });

    await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
    await userEvent.click(screen.getByRole('button', { name: 'Navigate away' }));

    await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('The patrol could not be saved. Please try again.');
    });

    expect(screen.getByTestId('test-location')).not.toHaveTextContent('/events/new');
    expect(screen.getByTestId('patrolOverview-title')).toHaveValue(`${patrolWithoutLeader.title} edited`);
  });

  describe('saving', () => {
    const clickSave = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const addNote = async (text) => {
      await userEvent.click(await screen.findByTestId('addNoteButton'));
      await userEvent.type(screen.getByTestId('activitySection-noteTextArea-'), text);
      await userEvent.click(screen.getByTestId(`activitySection-noteDone-${text}`));
    };

    const uploadAttachment = async (file) => {
      await userEvent.upload(await screen.findByTestId('addAttachmentButton'), file);
    };

    const setUploadStatus = (uploadId, status) => act(() => {
      store = {
        ...store,
        data: { ...store.data, userContent: { ...store.data.userContent, [uploadId]: { status, uploadId } } },
      };
      reduxStore.dispatch({ type: 'TEST_UPLOAD_STATUS_CHANGED' });
    });

    test('disables the save button while there is nothing to save', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('enables the save button once there are changes', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');

      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    const renderUntitledPatrol = async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = { ...patrolWithoutLeader, title: null };

      await renderPatrolOverview(patrolWithoutLeader.id);

      return screen.getByTestId('patrolOverview-title');
    };

    test('titles an untitled patrol after its patrol type, without repeating the type or anything to save', async () => {
      const titleInput = await renderUntitledPatrol();

      expect(titleInput.value).not.toBe('');
      expect(screen.queryByText(titleInput.value, { selector: 'p' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('disables the save button again when the user types back the type an untitled patrol shows', async () => {
      const titleInput = await renderUntitledPatrol();

      await userEvent.type(titleInput, '!');

      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();

      await userEvent.type(titleInput, '{Backspace}');

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('does not count emptying the title of an untitled patrol as a change', async () => {
      await userEvent.clear(await renderUntitledPatrol());

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('leaves an emptied title empty, so the patrol keeps going by its type', async () => {
      const titleInput = await renderUntitledPatrol();
      const typeTitle = titleInput.value;

      await userEvent.clear(titleInput);
      await userEvent.tab();

      expect(screen.getByTestId('patrolOverview-title')).toHaveValue('');
      expect(screen.getByRole('heading', { name: typeTitle })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('counts emptying the title of a titled patrol as a change', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await userEvent.clear(screen.getByTestId('patrolOverview-title'));

      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    test('keeps the save button disabled when an existing note only gained whitespace', async () => {
      await renderPatrolWithNotes();

      await userEvent.click(await screen.findByTestId('activitySection-editIcon-note1'));
      await userEvent.type(screen.getByTestId('activitySection-noteTextArea-note1'), '  ');

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('keeps the save button disabled when an existing note is emptied', async () => {
      await renderPatrolWithNotes();

      await userEvent.click(await screen.findByTestId('activitySection-editIcon-note1'));
      await userEvent.clear(screen.getByTestId('activitySection-noteTextArea-note1'));

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('keeps the save button disabled while a new note has no text yet', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await userEvent.click(await screen.findByTestId('addNoteButton'));

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('patches the patrol with the edited title only', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await clickSave();

      await waitFor(() => {
        expect(updatePatrol).toHaveBeenCalledWith({
          id: patrolWithoutLeader.id,
          title: `${patrolWithoutLeader.title} edited`,
        });
      });
    });

    test('patches the patrol with the whole notes collection when a note is added', async () => {
      await renderPatrolWithNotes();

      await addNote('a new note');
      await clickSave();

      await waitFor(() => {
        expect(updatePatrol).toHaveBeenCalledWith({
          id: patrolWithNotes.id,
          notes: [...patrolWithNotes.notes, { text: 'a new note' }],
        });
      });
    });

    test('patches the patrol with the whole notes collection when an existing note is edited', async () => {
      await renderPatrolWithNotes();

      await editFirstNote('First note edited');
      await userEvent.click(screen.getByTestId('activitySection-noteDone-note1'));
      await clickSave();

      const [firstNote, secondNote] = patrolWithNotes.notes;
      await waitFor(() => {
        expect(updatePatrol).toHaveBeenCalledWith({
          id: patrolWithNotes.id,
          notes: [{ ...firstNote, text: 'First note edited' }, secondNote],
        });
      });
    });

    test('attaches the uploaded attachments by their upload id without patching the patrol', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      await clickSave();

      await waitFor(() => {
        expect(attachPatrolFile).toHaveBeenCalledWith(patrolWithoutLeader.id, 'upload-file.pdf');
      });
      expect(updatePatrol).not.toHaveBeenCalled();
    });

    test('disables the save button while an attachment is uploading', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      setUploadStatus('upload-file.pdf', 'in_progress');

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

      setUploadStatus('upload-file.pdf', 'complete');

      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    test('saves without the attachments whose upload failed and drops them', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      setUploadStatus('upload-file.pdf', 'failed');
      await clickSave();

      await waitFor(() => {
        expect(screen.getByTestId('test-location')).not.toHaveTextContent(patrolWithoutLeader.id);
      });
      expect(updatePatrol).toHaveBeenCalledWith({
        id: patrolWithoutLeader.id,
        title: `${patrolWithoutLeader.title} edited`,
      });
      expect(attachPatrolFile).not.toHaveBeenCalled();
    });

    test('does not count an attachment whose upload failed as a change to save', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id);

      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      setUploadStatus('upload-file.pdf', 'failed');

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('keeps the user on the patrol until the uploads finish when they save on the way out', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      setUploadStatus('upload-file.pdf', 'in_progress');
      await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));
      await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

      expect(toast.warn).toHaveBeenCalledWith('Wait for the attachments to finish uploading, then save.');
      expect(updatePatrol).not.toHaveBeenCalled();
      expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithoutLeader.id}`);
    });

    test('lets the user discard their changes on the way out while an attachment is uploading', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      setUploadStatus('upload-file.pdf', 'in_progress');
      await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));
      await userEvent.click(await screen.findByText('Discard'));

      await waitFor(() => {
        expect(screen.getByTestId('test-location')).not.toHaveTextContent(patrolWithoutLeader.id);
      });
    });

    test('refreshes the patrol and redirects to the feed once the save succeeds', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      await clickSave();

      await waitFor(() => {
        expect(fetchPatrol).toHaveBeenCalledWith(patrolWithoutLeader.id);
      });
      await waitFor(() => {
        expect(screen.getByTestId('test-location')).not.toHaveTextContent(patrolWithoutLeader.id);
      });
      expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
      expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument();
    });

    test('keeps the pending changes and reports the error when the save fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Save error')));
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true });

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await clickSave();

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('The patrol could not be saved. Please try again.');
      });
      expect(fetchPatrol).toHaveBeenCalledWith(patrolWithoutLeader.id);
      expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithoutLeader.id}`);
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
      expect(screen.getByTestId('patrolOverview-title')).toHaveValue(`${patrolWithoutLeader.title} edited`);
    });

    test('redirects to the feed before the patrol refresh resolves', async () => {
      await renderPatrolWithNotes();

      fetchPatrol.mockImplementation(() => () => new Promise(() => {}));

      await addNote('a new note');
      await clickSave();

      await waitFor(() => {
        expect(screen.getByTestId('test-location')).not.toHaveTextContent(patrolWithNotes.id);
      });
      expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
    });

    test('does not report an error when only the refresh on the way out fails', async () => {
      await renderPatrolWithNotes();

      fetchPatrol.mockImplementation(() => () => Promise.reject(new Error('Refresh error')));

      await addNote('a new note');
      await clickSave();

      await waitFor(() => {
        expect(screen.getByTestId('test-location')).toHaveTextContent('/patrols');
      });
      expect(toast.error).not.toHaveBeenCalled();
    });

    test('saves the patrol, warns about the attachment and stays with it staged when it could not be attached', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      attachPatrolFile.mockRejectedValue(new Error('Attach error'));

      await renderPatrolWithNotes();

      await addNote('a new note');
      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      await clickSave();

      await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
      expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithNotes.id}`);
      expect(screen.getByText('file.pdf')).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith('Some attachments could not be uploaded. Please try again.');
      expect(updatePatrol).toHaveBeenCalledTimes(1);
    });

    test('reports the patrol save error and stays when the patrol update and an attachment both fail', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      attachPatrolFile.mockRejectedValue(new Error('Attach error'));
      updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Save error')));

      await renderPatrolWithNotes();

      await addNote('a new note');
      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      await clickSave();

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('The patrol could not be saved. Please try again.');
      });
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('test-location')).toHaveTextContent(`/patrols/${patrolWithNotes.id}`);
    });

    test('stays on the way out with the file staged when it could not be attached', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      attachPatrolFile.mockRejectedValue(new Error('Attach error'));
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      await renderPatrolOverview(patrolWithoutLeader.id, { withLocationDisplay: true, withNavigateAwayButton: true });

      await uploadAttachment(new File(['file contents'], 'file.pdf', { type: 'application/pdf' }));
      await userEvent.click(screen.getByRole('button', { name: 'Navigate away' }));
      await userEvent.click(await screen.findByTestId('navigation-prompt-positive-continue-btn'));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Some attachments could not be uploaded. Please try again.');
      });
      expect(screen.getByTestId('test-location')).not.toHaveTextContent('/events/new');
      expect(screen.getByText('file.pdf')).toBeInTheDocument();
    });
  });

  describe('title', () => {
    test('follows the patrol title while the user has not edited it', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      const { rerender } = await renderPatrolOverview(patrolWithoutLeader.id);

      expect(screen.getByTestId('patrolOverview-title')).toHaveValue(patrolWithoutLeader.title);

      store.data.patrolStore[patrolWithoutLeader.id] = { ...patrolWithoutLeader, title: 'Renamed patrol' };
      rerenderWithStore(rerender);

      expect(screen.getByTestId('patrolOverview-title')).toHaveValue('Renamed patrol');
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('keeps the edited title when the patrol changes underneath', async () => {
      store.data.patrolStore[patrolWithoutLeader.id] = patrolWithoutLeader;

      const { rerender } = await renderPatrolOverview(patrolWithoutLeader.id);

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');

      store.data.patrolStore[patrolWithoutLeader.id] = { ...patrolWithoutLeader, title: 'Renamed patrol' };
      rerenderWithStore(rerender);

      expect(screen.getByTestId('patrolOverview-title')).toHaveValue(`${patrolWithoutLeader.title} edited`);
      expect(screen.getByTestId('patrolOverview-title')).toHaveClass('unsaved');
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });
  });

  describe('patrol status', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    const openStatusSelect = () => userEvent.click(
      screen.getByRole('button', { name: /Change patrol status/ })
    );

    const selectStatus = async (name) => {
      await openStatusSelect();
      await userEvent.click(await screen.findByRole('menuitem', { name }));
    };

    const savedPayload = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => {
        expect(updatePatrol).toHaveBeenCalledTimes(1);
      });

      return updatePatrol.mock.calls[0][0];
    };

    const renderPatrolInStore = (patrol) => {
      store.data.patrolStore[patrolWithLeader.id] = { ...patrol, id: patrolWithLeader.id };

      return renderPatrolOverview(patrolWithLeader.id);
    };

    const withLastLeg = (patrol, segment) => ({
      ...patrol,
      patrol_segments: [{ ...patrol.patrol_segments.at(-1), ...segment }],
    });

    const pausedPatrol = {
      ...patrolWithLeader,
      patrol_segments: [
        {
          ...patrolWithLeader.patrol_segments.at(-1),
          time_range: { end_time: '2021-11-01T12:50:00.724000-07:00', start_time: '2021-11-01T11:50:00.724000-07:00' },
        },
        {
          ...patrolWithLeader.patrol_segments.at(-1),
          id: '1b3f1d66-5a26-4a12-9f5e-0a43c0f55a8e',
          is_pause: true,
          time_range: { end_time: null, start_time: '2021-11-01T12:50:00.724000-07:00' },
        },
      ],
    };

    const trackedLabels = () => ReactGA4.event.mock.calls
      .filter(([event]) => event.action === 'Select a status from patrol overview')
      .map(([event]) => event.label);

    test('follows the patrol state while the user has not picked one', async () => {
      const { rerender } = await renderPatrolInStore(patrolWithLeader);

      expect(screen.getByRole('button', { name: 'Active, Change patrol status' })).toBeInTheDocument();

      store.data.patrolStore[patrolWithLeader.id] = { ...patrolWithLeader, state: 'done' };
      rerenderWithStore(rerender);

      expect(screen.getByRole('button', { name: 'Done, Change patrol status' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('follows the patrol state as it transitions on its own', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-04-13T12:00:00.000Z'));

      await renderPatrolInStore(withLastLeg(patrolWithLeader, {
        time_range: { start_time: '2026-04-13T12:10:00.000Z', end_time: null },
      }));

      expect(screen.getByRole('button', { name: 'Ready to Start, Change patrol status' })).toBeInTheDocument();

      act(() => {
        jest.advanceTimersByTime(10 * 60_000 + 1);
      });

      expect(screen.getByRole('button', { name: 'Active, Change patrol status' })).toBeInTheDocument();
    });

    test('keeps the picked state when the patrol changes underneath', async () => {
      const { rerender } = await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');

      store.data.patrolStore[patrolWithLeader.id] = { ...patrolWithLeader, title: 'Renamed patrol' };
      rerenderWithStore(rerender);

      expect(screen.getByRole('button', { name: 'Done, Change patrol status' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    test('does not update the patrol until it is saved', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');

      expect(updatePatrol).not.toHaveBeenCalled();
    });

    test('enables saving once a status is picked', async () => {
      await renderPatrolInStore(patrolWithLeader);

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

      await selectStatus('End');

      expect(screen.getByText('Done')).toHaveClass('unsavedLabel');
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    test('drops the change when the status the patrol is already in is picked back', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');
      await selectStatus('Active');

      expect(screen.getByRole('button', { name: 'Active, Change patrol status' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('does not turn picking the status the patrol is already in into a change when it later moves on', async () => {
      const { rerender } = await renderPatrolInStore(patrolWithLeader);

      await selectStatus('Active');

      store.data.patrolStore[patrolWithLeader.id] = { ...patrolWithLeader, state: 'done' };
      rerenderWithStore(rerender);

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    test('still sends the picked status when the patrol reaches it on its own before saving', async () => {
      const { rerender } = await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');

      store.data.patrolStore[patrolWithLeader.id] = { ...patrolWithLeader, state: 'done' };
      rerenderWithStore(rerender);

      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
      expect((await savedPayload()).state).toBe('done');
    });

    test('sends the status picked last when another one replaces it', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');
      await selectStatus('Cancel');

      expect((await savedPayload()).state).toBe('cancelled');
    });

    test('sends the update built for the picked status when the patrol is saved', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');

      const payload = await savedPayload();

      expect(payload.id).toBe(patrolWithLeader.id);
      expect(payload.state).toBe('done');
      expect(payload.patrol_segments.at(-1).time_range.end_time).toBeTruthy();
    });

    test('sends the state alone when the patrol is cancelled', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('Cancel');

      expect(await savedPayload()).toEqual({ id: patrolWithLeader.id, state: 'cancelled' });
    });

    test('sends the picked status together with the edited title', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await selectStatus('Cancel');

      const payload = await savedPayload();

      expect(payload.state).toBe('cancelled');
      expect(payload.title).toMatch(/ edited$/);
    });

    test('stamps the status change with the moment the patrol is saved, not the moment it is picked', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-04-13T12:00:00.000Z'));
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

      await renderPatrolInStore(patrolWithLeader);

      await user.click(screen.getByRole('button', { name: /Change patrol status/ }));
      await user.click(await screen.findByRole('menuitem', { name: 'End' }));

      act(() => {
        jest.advanceTimersByTime(5 * 60_000);
      });

      await user.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => {
        expect(updatePatrol).toHaveBeenCalledTimes(1);
      });

      expect(updatePatrol.mock.calls[0][0].patrol_segments.at(-1).time_range.end_time)
        .toBe('2026-04-13T12:05:00.000Z');
    });

    test('builds the status update from the patrol as it stands when it is saved', async () => {
      const { rerender } = await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');

      store.data.patrolStore[patrolWithLeader.id] = withLastLeg(
        { ...patrolWithLeader, id: patrolWithLeader.id },
        { id: 'leg-changed-while-editing' }
      );
      rerenderWithStore(rerender);

      expect((await savedPayload()).patrol_segments.at(-1).id).toBe('leg-changed-while-editing');
    });

    test('pauses the patrol by adding a pause leg, without asking the user for one', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('Pause');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      const { patrol_segments: patrolSegments } = await savedPayload();

      expect(patrolSegments.at(-1).is_pause).toBe(true);
      expect(patrolSegments.at(-1).time_range.end_time).toBeNull();
      expect(patrolSegments.at(-2).time_range.end_time).toBe(patrolSegments.at(-1).time_range.start_time);
    });

    test('labels the move the saved status makes', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');
      await savedPayload();

      await waitFor(() => expect(ReactGA4.event).toHaveBeenCalledWith({
        action: 'Select a status from patrol overview',
        category: PATROL_OVERVIEW_CATEGORY,
        label: 'end',
      }));
    });

    test('labels resuming a paused patrol apart from the moves that also land it active', async () => {
      await renderPatrolInStore(pausedPatrol);

      await selectStatus('Resume');
      await savedPayload();

      await waitFor(() => expect(ReactGA4.event).toHaveBeenCalledWith({
        action: 'Select a status from patrol overview',
        category: PATROL_OVERVIEW_CATEGORY,
        label: 'resume',
      }));
    });

    test('tracks no move while the picked status is still unsaved', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');

      expect(trackedLabels()).toHaveLength(0);
    });

    test('tracks no move when the status the patrol is already in is picked back and saved', async () => {
      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');
      await selectStatus('Active');
      await userEvent.type(screen.getByTestId('patrolOverview-title'), ' edited');
      await savedPayload();

      expect(trackedLabels()).toHaveLength(0);
    });

    test('tracks no move when the patrol update fails', async () => {
      updatePatrol.mockImplementation(() => () => Promise.reject(new Error('Update error')));
      jest.spyOn(console, 'warn').mockImplementation(() => {});

      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('End');
      await savedPayload();

      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(trackedLabels()).toHaveLength(0);
    });

    test('prompts before navigating away with a picked status', async () => {
      store.data.patrolStore[patrolWithLeader.id] = patrolWithLeader;

      await renderPatrolOverview(patrolWithLeader.id, { withNavigateAwayButton: true });

      await selectStatus('End');
      await userEvent.click(screen.getByRole('button', { name: 'Navigate away' }));

      expect(await screen.findByTestId('navigation-prompt-positive-continue-btn')).toBeInTheDocument();
    });

    test('clears the picked status once the patrol update goes through', async () => {
      attachPatrolFile.mockRejectedValue(new Error('Attach error'));
      jest.spyOn(console, 'warn').mockImplementation(() => {});

      await renderPatrolInStore(patrolWithLeader);

      await selectStatus('Cancel');

      const fakeFile = new File(['file contents'], 'file.pdf', { type: 'application/pdf' });
      await userEvent.upload(screen.getByTestId('addAttachmentButton'), fakeFile);

      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Active, Change patrol status' })).toBeInTheDocument();
      });
      expect(updatePatrol).toHaveBeenCalledWith({ id: patrolWithLeader.id, state: 'cancelled' });
    });
  });
});
