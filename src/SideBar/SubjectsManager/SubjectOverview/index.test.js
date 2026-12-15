import { Provider } from 'react-redux';
import { Route, Routes, useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { fetchSubject } from '../../../ducks/subjects';
import { fetchSubjectLedPatrols } from '../../../ducks/patrols';
import { fetchSubjectReportedEvents } from '../../../ducks/events';
import { GPS_FORMATS } from '../../../utils/location';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen, waitFor, within } from '../../../test-utils';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import { TrackerContext } from '../../../utils/analytics';
import useIsImageLight from './utils/useIsImageLight';

import SubjectOverview from './';

jest.mock('../../../ducks/events', () => ({
  ...jest.requireActual('../../../ducks/events'),
  fetchSubjectReportedEvents: jest.fn(),
}));
jest.mock('../../../ducks/patrols', () => ({
  ...jest.requireActual('../../../ducks/patrols'),
  fetchSubjectLedPatrols: jest.fn(),
}));
jest.mock('../../../ducks/subjects', () => ({
  ...jest.requireActual('../../../ducks/subjects'),
  fetchSubject: jest.fn(),
}));
jest.mock('./utils/useIsImageLight', () => jest.fn());

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="subjectOverview-location">{location.pathname}</p>;
};

const makeFetchError = (status) => Object.assign(new Error('Request failed'), { response: { status } });

describe('SideBar - SubjectsManager - SubjectOverview', () => {
  let rejectFetchSubject;
  let state;
  let track;

  beforeEach(() => {
    fetchSubject.mockImplementation(() => () => new Promise((_, reject) => {
      rejectFetchSubject = reject;
    }));
    fetchSubjectLedPatrols.mockImplementation(() => () => new Promise(() => {}));
    fetchSubjectReportedEvents.mockImplementation(() => () => new Promise(() => {}));
    track = jest.fn();
    useIsImageLight.mockReturnValue(false);

    state = {
      data: {
        subjectStore: {
          najin: {
            id: 'najin',
            image_url: '/static/rhino-black.svg',
            last_position: {
              geometry: { coordinates: [36.8, -1.3], type: 'Point' },
              properties: { coordinateProperties: { time: '2026-11-02T21:58:00Z' } },
            },
            name: 'Najin',
            subject_subtype: 'rhino',
            subject_type: 'wildlife',
            tracks_available: true,
          },
        },
        subjectTypes: {
          error: null,
          isLoaded: true,
          types: [{
            display: 'Wildlife',
            subtypes: [{ display: 'Rhino', subject_type: 'wildlife', value: 'rhino' }],
            value: 'wildlife',
          }],
        },
      },
      view: {
        coordinateReferenceSystems: {
          selectedCoordinateRepresentations: Object.values(GPS_FORMATS),
          storedSystems: [],
        },
        heatmapSubjectIDs: [],
        subjectTrackState: { pinned: [], visible: [] },
        systemConfig: { [SYSTEM_CONFIG_FLAGS.EVENTS]: true },
        userPreferences: { gpsFormat: GPS_FORMATS.DEG },
      },
    };
  });

  const renderSubjectOverview = (subjectId = 'najin') => render(
    <Provider store={mockStore(state)}>
      <TrackerContext.Provider value={{ track }}>
        <Routes>
          <Route element={<SubjectOverview />} path="/subjects/:subjectId" />

          <Route element={null} path="*" />
        </Routes>

        <LocationDisplay />
      </TrackerContext.Provider>
    </Provider>,
    { initialEntries: [`/subjects/${subjectId}`] }
  );

  test('shows a loader until the subject loads', () => {
    renderSubjectOverview('unknown');

    expect(screen.getByRole('status')).toHaveTextContent('Loading the subject');
    expect(fetchSubject).toHaveBeenCalledWith('unknown');
  });

  test('shows a skeleton of the subject page while the subject loads', () => {
    renderSubjectOverview('unknown');

    expect(screen.getByTestId('subjectOverviewSkeleton')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  });

  test('shows the subject the store holds while refreshing it', () => {
    renderSubjectOverview();

    expect(screen.getByRole('heading', { level: 2, name: 'Najin' })).toBeVisible();
    expect(screen.getByText('Rhino')).toBeVisible();
    expect(fetchSubject).toHaveBeenCalledWith('najin');
  });

  test('titles its header with the name of the subject, marked as the title of the panel', () => {
    renderSubjectOverview();

    expect(screen.getByRole('heading', { level: 2, name: 'Najin' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Najin' })).toHaveAttribute('data-sidebar-panel-title');
  });

  test('shows the icon of the subject on no background when it is dark enough', () => {
    renderSubjectOverview();

    const icon = screen.getByRole('group', { name: 'Najin' }).querySelector('img');

    expect(icon).toHaveAttribute('src', expect.stringMatching(/\/static\/rhino-black\.svg$/));
    expect(useIsImageLight).toHaveBeenLastCalledWith(icon.getAttribute('src'));
    expect(icon.parentElement).not.toHaveClass('light');
  });

  test('shows a light icon of the subject on a dark background', () => {
    useIsImageLight.mockReturnValue(true);
    renderSubjectOverview();

    expect(screen.getByRole('group', { name: 'Najin' }).querySelector('img').parentElement).toHaveClass('light');
  });

  test('leads back to the Subjects tab from its breadcrumbs, which end in the name of the subject', () => {
    renderSubjectOverview();

    const breadcrumbs = within(screen.getByRole('navigation', { name: 'Subject navigation' }));

    expect(breadcrumbs.getByRole('link', { name: 'Subjects' })).toHaveAttribute('href', '/subjects');
    expect(breadcrumbs.getByText('Najin')).toBeVisible();
  });

  test('offers the map actions of the subject', () => {
    renderSubjectOverview();

    expect(screen.getByRole('button', { name: 'Show the track of Najin' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Zoom to the track of Najin' })).toBeVisible();
  });

  test('opens on the overview of the subject', () => {
    renderSubjectOverview();

    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 3, name: 'Status' })).toBeVisible();
    expect(fetchSubjectReportedEvents).not.toHaveBeenCalled();
  });

  test('shows the links of the subject when the user opens its tab', async () => {
    renderSubjectOverview();

    await userEvent.click(screen.getByRole('tab', { name: 'Links' }));

    expect(screen.getByRole('status')).toHaveTextContent('Loading the links');
    expect(fetchSubjectReportedEvents).toHaveBeenCalledWith('najin', expect.anything());
    expect(track).toHaveBeenCalledWith('Click a tab in subject overview', 'links');
  });

  test('goes back to the Subjects tab when DAS says the user cannot see the subject the store holds', async () => {
    renderSubjectOverview();

    rejectFetchSubject(makeFetchError(403));

    await waitFor(() => expect(screen.getByTestId('subjectOverview-location')).toHaveTextContent(/^\/subjects$/));
  });

  test('goes back to the Subjects tab when the subject does not exist', async () => {
    renderSubjectOverview('unknown');

    rejectFetchSubject(makeFetchError(404));

    await waitFor(() => expect(screen.getByTestId('subjectOverview-location')).toHaveTextContent(/^\/subjects$/));
  });

  test('goes back to the Subjects tab when the subject cannot be loaded at all', async () => {
    renderSubjectOverview('unknown');

    rejectFetchSubject(makeFetchError(500));

    await waitFor(() => expect(screen.getByTestId('subjectOverview-location')).toHaveTextContent(/^\/subjects$/));
  });

  test('keeps showing the subject the store holds when refreshing it fails for another reason', async () => {
    renderSubjectOverview();

    rejectFetchSubject(makeFetchError(500));
    await screen.findByRole('heading', { level: 2, name: 'Najin' });

    expect(screen.getByTestId('subjectOverview-location')).toHaveTextContent('/subjects/najin');
  });

  test('goes back to the Subjects tab for gear, which shows only in the gear list', () => {
    state.data.subjectStore.najin.subject_subtype = 'ropeless_buoy_gearset';
    renderSubjectOverview();

    expect(screen.getByTestId('subjectOverview-location')).toHaveTextContent(/^\/subjects$/);
  });
});
