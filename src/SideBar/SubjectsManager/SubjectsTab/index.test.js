import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { fetchSubjectGroups, fetchSubjects } from '../../../ducks/subjects';
import { fetchSubjectTypes } from '../../../ducks/subject-types';
import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../../constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen, within } from '../../../test-utils';
import { setSubjectTypeTabKey } from '../../../ducks/subjects-tab';
import { TrackerContext } from '../../../utils/analytics';

import { SidebarScrollProvider } from '../../../SidebarScrollContext';

import SubjectsTab from './';

jest.mock('../../../ducks/subjects', () => ({
  ...jest.requireActual('../../../ducks/subjects'),
  fetchSubjectGroups: jest.fn(),
  fetchSubjects: jest.fn(),
}));
jest.mock('../../../ducks/subject-types', () => ({
  ...jest.requireActual('../../../ducks/subject-types'),
  fetchSubjectTypes: jest.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="subjectsTab-location">{`${location.pathname}${location.search}`}</p>;
};

const makeSubjectType = (value, display, subtypes = []) => ({ display, subtypes, value });

describe('SideBar - SubjectsManager - SubjectsTab', () => {
  let state;
  let track;

  beforeEach(() => {
    fetchSubjectGroups.mockImplementation(() => () => {});
    fetchSubjects.mockImplementation(() => () => {});
    fetchSubjectTypes.mockImplementation(() => () => {});

    state = {
      data: {
        mapLayerFilter: { hiddenSubjectIDs: [] },
        subjectGroups: [{
          id: 'rangers',
          name: 'Rangers',
          subgroups: [{ id: 'north', name: 'North', subgroups: [], subjects: ['ranger-1'] }],
          subjects: ['elephant-1', 'truck-1'],
        }],
        subjectGroupsStatus: { error: null, isLoaded: true },
        subjectsStatus: { error: null, isLoaded: true, isLoading: false },
        subjectStore: {
          'elephant-1': { id: 'elephant-1', name: 'Elephant 1', subject_subtype: 'elephant', subject_type: 'wildlife' },
          'ranger-1': { id: 'ranger-1', name: 'Ranger 1', subject_subtype: 'ranger', subject_type: 'person' },
          'truck-1': { id: 'truck-1', name: 'Truck 1', subject_subtype: 'truck', subject_type: 'vehicle' },
        },
        subjectTypes: {
          error: null,
          isLoaded: true,
          types: [
            makeSubjectType('aircraft', 'Aircraft'),
            makeSubjectType('person', 'Person', [{ display: 'Ranger', subject_type: 'person', value: 'ranger' }]),
            makeSubjectType('stationary-object', 'Stationary Object'),
            makeSubjectType('vehicle', 'Vehicle', [{ display: 'Truck', subject_type: 'vehicle', value: 'truck' }]),
            makeSubjectType('wildlife', 'Wildlife', [{ display: 'Elephant', subject_type: 'wildlife', value: 'elephant' }]),
          ],
        },
      },
      view: {
        heatmapSubjectIDs: [],
        subjectListFilter: {
          grouped: true,
          sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
          sortDirection: SORT_DIRECTION.down,
          text: '',
        },
        subjectsTab: { expandedSubjectTreeNodeIds: {}, subjectTypeTabKey: null },
        subjectTrackState: { pinned: [], visible: [] },
      },
    };
    track = jest.fn();
  });

  const renderSubjectsTab = (url = '/subjects') => {
    const mockedStore = mockStore(state);

    return {
      ...render(
        <Provider store={mockedStore}>
          <TrackerContext.Provider value={{ track }}>
            <SidebarScrollProvider>
              <SubjectsTab />

              <LocationDisplay />
            </SidebarScrollProvider>
          </TrackerContext.Provider>
        </Provider>,
        { initialEntries: [url] }
      ),
      mockedStore,
    };
  };

  test('shows a loader until the subject types and groups load', () => {
    state.data.subjectGroupsStatus.isLoaded = false;
    renderSubjectsTab();

    expect(screen.getByRole('status')).toHaveTextContent('Loading subjects');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  test('shows a skeleton of the tabs, filters and subject tree while it loads', () => {
    state.data.subjectGroupsStatus.isLoaded = false;
    renderSubjectsTab();

    expect(within(screen.getByRole('status')).getByTestId('subjectsTabSkeleton')).toBeInTheDocument();
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  test('gives its skeleton the tabs of the subject types once they load', () => {
    state.data.subjectGroupsStatus.isLoaded = false;
    state.data.subjectTypes.types = state.data.subjectTypes.types.slice(0, 3);
    renderSubjectsTab();

    expect(screen.getAllByTestId('subjectsTabSkeleton-tab').map((tab) => tab.textContent))
      .toEqual(['Aircraft', 'Person', 'Stationary Object']);
  });

  test('gives its skeleton the tabs of a default site until the subject types load', () => {
    state.data.subjectTypes = { error: null, isLoaded: false, types: [] };
    renderSubjectsTab();

    expect(screen.getAllByTestId('subjectsTabSkeleton-tab')).toHaveLength(5);
  });

  test('shows subject rows in the skeleton while it loads an ungrouped list', () => {
    state.data.subjectGroupsStatus.isLoaded = false;
    state.view.subjectListFilter.grouped = false;
    renderSubjectsTab();

    expect(screen.queryByTestId('subjectsTabSkeleton-groupRow')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('subjectsTabSkeleton-subjectRow').length).toBeGreaterThan(0);
  });

  test('shows a loader until every subject the user can see loads', () => {
    state.data.subjectsStatus.isLoaded = false;
    renderSubjectsTab();

    expect(screen.getByRole('status')).toHaveTextContent('Loading subjects');
  });

  test('fetches every subject the user can see once', () => {
    state.data.subjectsStatus.isLoaded = false;
    renderSubjectsTab();

    expect(fetchSubjects).toHaveBeenCalledTimes(1);
  });

  test('does not fetch the subjects again once they load or while they load', () => {
    renderSubjectsTab();
    state.data.subjectsStatus = { error: null, isLoaded: false, isLoading: true };
    renderSubjectsTab();

    expect(fetchSubjects).not.toHaveBeenCalled();
  });

  test('shows an error when the subject types fail to load', () => {
    state.data.subjectTypes.error = new Error('Network error');
    renderSubjectsTab();

    expect(screen.getByRole('alert')).toHaveTextContent('The subjects couldn\'t be loaded.');
  });

  test('shows an error when the subject groups fail to load', () => {
    state.data.subjectGroupsStatus.error = new Error('Network error');
    renderSubjectsTab();

    expect(screen.getByRole('alert')).toHaveTextContent('The subjects couldn\'t be loaded.');
  });

  test('shows an error when the subjects fail to load', () => {
    state.data.subjectsStatus.error = new Error('Network error');
    renderSubjectsTab();

    expect(screen.getByRole('alert')).toHaveTextContent('The subjects couldn\'t be loaded.');
  });

  test('loads again only what failed when the user tries again', async () => {
    state.data.subjectGroupsStatus.error = new Error('Network error');
    state.data.subjectTypes.error = new Error('Network error');
    renderSubjectsTab();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(fetchSubjectTypes).toHaveBeenCalledTimes(1);
    expect(fetchSubjectGroups).toHaveBeenCalledTimes(1);
    expect(fetchSubjects).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('Retry loading the subjects');
  });

  test('shows the loader while it tries loading again', async () => {
    let resolveFetchSubjects;
    fetchSubjects.mockImplementation(() => () => new Promise((resolve) => {
      resolveFetchSubjects = resolve;
    }));
    state.data.subjectsStatus.error = new Error('Network error');
    renderSubjectsTab();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('status')).toHaveTextContent('Loading subjects');

    resolveFetchSubjects();

    expect(await screen.findByRole('alert')).toHaveTextContent('The subjects couldn\'t be loaded.');
  });

  test('says when the site has no subject types', () => {
    state.data.subjectTypes.types = [];
    renderSubjectsTab();

    expect(screen.getByText('There are no subject types.')).toBeVisible();
  });

  test('gives the first four subject types a tab each, and the rest an Other tab', () => {
    renderSubjectsTab();

    const tabs = within(screen.getByRole('tablist', { name: 'Subject types' })).getAllByRole('tab');

    expect(tabs.map((tab) => tab.textContent)).toEqual(['Aircraft', 'Person', 'Stationary Object', 'Vehicle', 'Other']);
  });

  test('opens the first tab, and names it in the URL, when the URL names none', () => {
    renderSubjectsTab();

    expect(screen.getByRole('tab', { name: 'Aircraft' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('There are no subjects of this type.')).toBeVisible();
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=aircraft');
  });

  test('opens the tab the URL names', () => {
    renderSubjectsTab('/subjects?type=person');

    expect(screen.getByRole('tab', { name: 'Person' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('All Person')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Rangers' })).toBeVisible();
    expect(screen.queryByText('Truck 1')).not.toBeInTheDocument();
  });

  test('opens the Other tab when the URL names a type it holds', () => {
    renderSubjectsTab('/subjects?type=wildlife');

    expect(screen.getByRole('tab', { name: 'Other' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=other');
  });

  test('reopens the tab the user was on last when the URL names none', () => {
    state.view.subjectsTab.subjectTypeTabKey = 'vehicle';
    renderSubjectsTab();

    expect(screen.getByRole('tab', { name: 'Vehicle' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=vehicle');
  });

  test('reopens the tab the user was on last when the URL names an unknown type', () => {
    state.view.subjectsTab.subjectTypeTabKey = 'vehicle';
    renderSubjectsTab('/subjects?type=unknown');

    expect(screen.getByRole('tab', { name: 'Vehicle' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=vehicle');
  });

  test('opens the first tab when the tab the user was on last no longer exists', () => {
    state.view.subjectsTab.subjectTypeTabKey = 'retired';
    renderSubjectsTab();

    expect(screen.getByRole('tab', { name: 'Aircraft' })).toHaveAttribute('aria-selected', 'true');
  });

  test('scrolls the open tab into view, which a narrow screen could leave out of it', () => {
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderSubjectsTab('/subjects?type=other');
    delete Element.prototype.scrollIntoView;

    expect(scrollIntoView.mock.contexts).toEqual([screen.getByRole('tab', { name: 'Other' })]);
  });

  test('remembers the tab it shows for the next visit', () => {
    const { mockedStore } = renderSubjectsTab('/subjects?type=person');

    expect(mockedStore.getActions()).toContainEqual(setSubjectTypeTabKey('person'));
  });

  test('lists the subjects in no group after the groups of their type', () => {
    state.data.subjectStore['ranger-2'] = {
      id: 'ranger-2',
      name: 'Ranger 2',
      subject_subtype: 'ranger',
      subject_type: 'person',
    };
    renderSubjectsTab('/subjects?type=person');

    const visibilityCheckboxes = within(screen.getByRole('list', { name: 'Subjects' })).getAllByRole('checkbox');

    expect(visibilityCheckboxes).toHaveLength(3);
    expect(visibilityCheckboxes[0]).toHaveAccessibleName('Show All Person on the map');
    expect(visibilityCheckboxes[1]).toHaveAccessibleName('Show Rangers on the map');
    expect(visibilityCheckboxes[2]).toHaveAccessibleName('Show Ranger 2 on the map');
  });

  test('puts the tab the user opens in the URL', async () => {
    renderSubjectsTab('/subjects?type=person');

    await userEvent.click(screen.getByRole('tab', { name: 'Vehicle' }));

    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=vehicle');
    expect(track).toHaveBeenCalledWith('Open a subject type tab', 'vehicle');
  });

  test('moves the focus with the selection when the arrow keys change the tab', async () => {
    renderSubjectsTab('/subjects?type=person');

    screen.getByRole('tab', { name: 'Person' }).focus();
    await userEvent.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Stationary Object' })).toHaveFocus();
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=stationary-object');

    await userEvent.keyboard('{ArrowLeft}');

    expect(screen.getByRole('tab', { name: 'Person' })).toHaveFocus();
  });

  test('moves the selection and the focus to the first and last tabs with Home and End', async () => {
    renderSubjectsTab('/subjects?type=person');

    screen.getByRole('tab', { name: 'Person' }).focus();
    await userEvent.keyboard('{End}');

    expect(screen.getByRole('tab', { name: 'Other' })).toHaveFocus();
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=other');

    await userEvent.keyboard('{Home}');

    expect(screen.getByRole('tab', { name: 'Aircraft' })).toHaveFocus();
    expect(screen.getByTestId('subjectsTab-location')).toHaveTextContent('/subjects?type=aircraft');
  });

  test('lists the subject types of the Other tab as rows', () => {
    renderSubjectsTab('/subjects?type=other');

    const subjectList = screen.getByRole('list', { name: 'Subjects' });

    expect(within(subjectList).getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Wildlife']);
    expect(screen.queryByText(/^All /)).not.toBeInTheDocument();
  });

  test('lists only the subjects of the tab when the list is not grouped', () => {
    state.view.subjectListFilter.grouped = false;
    renderSubjectsTab('/subjects?type=person');

    const subjectList = screen.getByRole('list', { name: 'Subjects' });

    expect(within(subjectList).getAllByRole('listitem').map((row) => row.textContent))
      .toEqual(['All Person', 'Ranger 1']);
  });

  test('says when no subject matches the search', () => {
    state.view.subjectListFilter.text = 'elephant';
    renderSubjectsTab('/subjects?type=person');

    expect(screen.getByRole('searchbox', { name: 'Search subjects' })).toHaveValue('elephant');
    expect(screen.getByText('No subjects match your search.')).toBeVisible();
  });

  test('expands every row while searching', () => {
    state.view.subjectListFilter.text = 'ranger';
    renderSubjectsTab('/subjects?type=person');

    expect(screen.getByRole('button', { name: 'Contents of Rangers' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Contents of North' })).toHaveAttribute('aria-expanded', 'true');
  });
});
