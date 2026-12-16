import { http, HttpResponse } from 'msw/http';
import { Provider } from 'react-redux';
import { setupServer } from 'msw/node';
import userEvent from '@testing-library/user-event';

import { addHeatmapSubjects, removeHeatmapSubjects } from '../../../ducks/map-ui';
import { FETCH_SUBJECTS_START, SUBJECTS_API_URL } from '../../../ducks/subjects';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import { hideSubjects, showSubjects } from '../../../ducks/map-layer-filter';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen } from '../../../test-utils';
import { TrackerContext } from '../../../utils/analytics';

import AllSubjectsTab from './';

jest.mock('../../../ducks/map-ui', () => ({
  ...jest.requireActual('../../../ducks/map-ui'),
  addHeatmapSubjects: jest.fn(),
  removeHeatmapSubjects: jest.fn(),
}));
jest.mock('../../../utils/tracks', () => ({
  ...jest.requireActual('../../../utils/tracks'),
  fetchTracksIfNecessary: jest.fn(),
}));

const server = setupServer(http.get(SUBJECTS_API_URL, () => HttpResponse.json({ data: [] })));

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const makeSubject = (id, overrides = {}) => ({
  id,
  name: id,
  subject_subtype: 'elephant',
  subject_type: 'wildlife',
  tracks_available: true,
  ...overrides,
});

describe('SideBar - MapLayersTab - AllSubjectsTab', () => {
  let mockedStore;
  let store;
  let track;

  beforeEach(() => {
    addHeatmapSubjects.mockImplementation(() => () => {});
    fetchTracksIfNecessary.mockResolvedValue();
    removeHeatmapSubjects.mockImplementation(() => () => {});
    track = jest.fn();

    store = {
      data: {
        mapLayerFilter: { hiddenSubjectIDs: [] },
        subjectsStatus: { error: null, isLoaded: true, isLoading: false },
        subjectStore: {
          'elephant-1': makeSubject('elephant-1'),
          'gearset-1': makeSubject('gearset-1', { subject_subtype: 'ropeless_buoy_gearset' }),
          'radio-1': makeSubject('radio-1', { subject_subtype: 'ranger', tracks_available: false }),
        },
      },
      view: { heatmapSubjectIDs: [] },
    };
  });

  const renderAllSubjectsTab = () => {
    mockedStore = mockStore(store);

    return render(
      <Provider store={mockedStore}>
        <TrackerContext.Provider value={{ track }}>
          <AllSubjectsTab />
        </TrackerContext.Provider>
      </Provider>
    );
  };

  const getFetchSubjectsStartActions = () => mockedStore.getActions()
    .filter((action) => action.type === FETCH_SUBJECTS_START);

  describe('the visibility button', () => {
    const getVisibilityButton = () => screen.getByRole('button', { name: 'Show every subject on the map' });

    test('hides every subject but gear when all of them are visible', async () => {
      renderAllSubjectsTab();

      expect(getVisibilityButton()).toHaveAttribute('aria-pressed', 'true');

      await userEvent.click(getVisibilityButton());

      expect(mockedStore.getActions()).toContainEqual(hideSubjects('elephant-1', 'radio-1'));
      expect(track).toHaveBeenCalledWith('Hide all subjects on the map', '2');
    });

    test('shows every subject when some of them are hidden', async () => {
      store.data.mapLayerFilter.hiddenSubjectIDs = ['radio-1'];
      renderAllSubjectsTab();

      expect(getVisibilityButton()).toHaveAttribute('aria-pressed', 'mixed');

      await userEvent.click(getVisibilityButton());

      expect(mockedStore.getActions()).toContainEqual(showSubjects('elephant-1', 'radio-1'));
      expect(track).toHaveBeenCalledWith('Show all subjects on the map', '2');
    });

    test('shows every subject when all of them are hidden', async () => {
      store.data.mapLayerFilter.hiddenSubjectIDs = ['elephant-1', 'radio-1'];
      renderAllSubjectsTab();

      expect(getVisibilityButton()).toHaveAttribute('aria-pressed', 'false');

      await userEvent.click(getVisibilityButton());

      expect(mockedStore.getActions()).toContainEqual(showSubjects('elephant-1', 'radio-1'));
    });

    test('can be operated with the keyboard', async () => {
      renderAllSubjectsTab();

      await userEvent.tab();
      await userEvent.keyboard('{Enter}');

      expect(getVisibilityButton()).toHaveFocus();
      expect(mockedStore.getActions()).toContainEqual(hideSubjects('elephant-1', 'radio-1'));
    });
  });

  describe('the heatmap button', () => {
    test('adds the subjects with tracks to the heatmap after fetching their tracks', async () => {
      renderAllSubjectsTab();

      await userEvent.click(screen.getByRole('button', { name: 'Heatmap off' }));

      expect(fetchTracksIfNecessary).toHaveBeenCalledWith(['elephant-1']);
      expect(addHeatmapSubjects).toHaveBeenCalledWith('elephant-1');
    });

    test('removes the subjects from the heatmap when all of them are in it', async () => {
      store.view.heatmapSubjectIDs = ['elephant-1'];
      renderAllSubjectsTab();

      await userEvent.click(screen.getByRole('button', { name: 'Heatmap on' }));

      expect(fetchTracksIfNecessary).not.toHaveBeenCalled();
      expect(removeHeatmapSubjects).toHaveBeenCalledWith('elephant-1');
    });

    test('adds every subject when only some of them are in the heatmap', async () => {
      store.data.subjectStore['elephant-2'] = makeSubject('elephant-2');
      store.view.heatmapSubjectIDs = ['elephant-1'];
      renderAllSubjectsTab();

      const heatmapButton = screen.getByRole('button', { name: 'Heatmap on' });

      expect(heatmapButton).toHaveClass('partial');

      await userEvent.click(heatmapButton);

      expect(addHeatmapSubjects).toHaveBeenCalledWith('elephant-1', 'elephant-2');
    });

    test('is disabled when no subject has a track', () => {
      store.data.subjectStore = { 'radio-1': makeSubject('radio-1', { tracks_available: false }) };
      renderAllSubjectsTab();

      expect(screen.getByRole('button', { name: 'Heatmap off' })).toBeDisabled();
    });
  });

  test('fetches the subjects when they have not loaded yet', () => {
    store.data.subjectsStatus = { error: null, isLoaded: false, isLoading: false };
    renderAllSubjectsTab();

    expect(getFetchSubjectsStartActions()).toHaveLength(1);
  });

  test('shows a loading skeleton until the subjects have loaded', () => {
    store.data.subjectsStatus = { error: null, isLoaded: false, isLoading: true };
    renderAllSubjectsTab();

    expect(screen.getByText('Loading subjects')).toBeInTheDocument();
    expect(screen.getByTestId('allSubjectsTabSkeleton')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('shows its buttons once the subjects request fails', () => {
    store.data.subjectsStatus = { error: new Error('Network Error'), isLoaded: true, isLoading: false };
    renderAllSubjectsTab();

    expect(screen.queryByText('Loading subjects')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Heatmap off' })).toBeInTheDocument();
  });

  test('does not fetch the subjects again once they loaded', () => {
    renderAllSubjectsTab();

    expect(getFetchSubjectsStartActions()).toHaveLength(0);
  });
});
