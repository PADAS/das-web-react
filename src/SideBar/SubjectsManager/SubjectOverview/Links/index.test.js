import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../../../../utils/announcer';
import { fetchSubjectLedPatrols } from '../../../../ducks/patrols';
import { fetchSubjectReportedEvents } from '../../../../ducks/events';
import { mockStore } from '../../../../__test-helpers/MockStore';
import { act, render, screen, waitFor, within } from '../../../../test-utils';
import { PERMISSION_KEYS, PERMISSIONS, SORT_DIRECTION, SYSTEM_CONFIG_FLAGS } from '../../../../constants';
import { TEXT_FILTER_DEBOUNCE_DELAY } from '../../SubjectListFilters';
import { TrackerContext } from '../../../../utils/analytics';

import Links from './';

jest.mock('../../../../ducks/events', () => ({
  ...jest.requireActual('../../../../ducks/events'),
  fetchSubjectReportedEvents: jest.fn(),
}));
jest.mock('../../../../ducks/patrols', () => ({
  ...jest.requireActual('../../../../ducks/patrols'),
  fetchSubjectLedPatrols: jest.fn(),
}));

const NEXT_PAGE_URL = 'https://das.test/api/v1.0/activity/events/?page=2';

const SUBJECT = { id: 'najin', name: 'Najin' };

const makeEvent = (id, time) => ({ id, priority: 0, serial_number: 1, time, title: id });

const makePatrol = (id, startTime) => ({
  id,
  patrol_segments: [{
    id: `${id}-leg`,
    leader: { id: SUBJECT.id },
    scheduled_start: null,
    time_range: { start_time: startTime },
  }],
  serial_number: 1,
  state: 'done',
  title: id,
});

describe('SideBar - SubjectsManager - SubjectOverview - Links', () => {
  let events;
  let patrols;
  let store;
  let track;

  beforeEach(() => {
    events = [makeEvent('Snare', '2026-11-06T17:30:00Z'), makeEvent('Carcass', '2026-10-01T09:00:00Z')];
    patrols = [
      makePatrol('Foot patrol', '2026-10-28T18:00:00Z'),
      makePatrol('Planned patrol', null),
      makePatrol('Boat patrol', '2026-09-01T07:00:00Z'),
    ];
    store = {
      data: {
        eventStore: {},
        eventTypes: [],
        patrolTypes: [],
        user: { permissions: { [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.READ] } },
      },
      view: {
        systemConfig: { [SYSTEM_CONFIG_FLAGS.EVENTS]: true, [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true },
      },
    };
    track = jest.fn();

    fetchSubjectLedPatrols.mockImplementation(() => async () => patrols);
    fetchSubjectReportedEvents.mockImplementation(() => async () => ({ next: null, results: events }));
  });

  const renderLinks = () => render(
    <Provider store={mockStore(store)}>
      <TrackerContext.Provider value={{ track }}>
        <Links subject={SUBJECT} />
      </TrackerContext.Provider>
    </Provider>
  );

  const findLinkList = () => screen.findByRole('list', { name: 'Events and patrols linked to Najin' });

  const getOpenLinkLabels = () => within(screen.getByRole('list', { name: 'Events and patrols linked to Najin' }))
    .getAllByRole('link')
    .map((link) => link.getAttribute('aria-label'));

  test('shows a loader until both the events and the patrols load', async () => {
    fetchSubjectLedPatrols.mockImplementation(() => () => new Promise(() => {}));
    renderLinks();

    expect(screen.getByText('Loading the links')).toBeInTheDocument();
    await waitFor(() => expect(fetchSubjectReportedEvents).toHaveBeenCalled());
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('shows a skeleton of the links while they load', async () => {
    fetchSubjectLedPatrols.mockImplementation(() => () => new Promise(() => {}));
    renderLinks();

    expect(screen.getByTestId('linksSkeleton')).toHaveAttribute('aria-hidden', 'true');
    await waitFor(() => expect(fetchSubjectReportedEvents).toHaveBeenCalled());
  });

  test('lists the events the subject reported and the patrols it led, most recent first', async () => {
    renderLinks();

    await findLinkList();

    expect(getOpenLinkLabels()).toEqual([
      'View event Snare',
      'View patrol Foot patrol',
      'View event Carcass',
      'View patrol Boat patrol',
      'View patrol Planned patrol',
    ]);
    expect(fetchSubjectReportedEvents)
      .toHaveBeenCalledWith('najin', expect.objectContaining({ searchText: '', sortDirection: SORT_DIRECTION.down }));
    expect(fetchSubjectLedPatrols).toHaveBeenCalledWith('najin', expect.objectContaining({ searchText: '' }));
  });

  test('says how each link relates to the subject', async () => {
    renderLinks();

    await findLinkList();
    const linkItems = screen.getAllByRole('listitem');

    expect(linkItems[0]).toHaveTextContent('SnareReported By');
    expect(linkItems[1]).toHaveTextContent('Foot patrolTeam Lead');
  });

  test('lists the oldest first once the user flips the sort, keeping the patrols without a start last', async () => {
    renderLinks();

    await findLinkList();
    events.reverse();
    await userEvent.click(screen.getByRole('button', { name: 'Sort links in ascending order' }));
    await waitFor(() => expect(getOpenLinkLabels()[0]).toBe('View patrol Boat patrol'));

    expect(getOpenLinkLabels()).toEqual([
      'View patrol Boat patrol',
      'View event Carcass',
      'View patrol Foot patrol',
      'View event Snare',
      'View patrol Planned patrol',
    ]);
    expect(screen.getByRole('button', { name: 'Sort links in descending order' }))
      .toHaveAttribute('aria-pressed', 'true');
    expect(fetchSubjectReportedEvents)
      .toHaveBeenLastCalledWith('najin', expect.objectContaining({ sortDirection: SORT_DIRECTION.up }));
    expect(fetchSubjectLedPatrols).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('Sort the links of a subject', SORT_DIRECTION.up);
  });

  test('holds back the patrols older than the last event loaded while older events remain', async () => {
    fetchSubjectReportedEvents.mockImplementation(() => async () => ({ next: NEXT_PAGE_URL, results: events }));
    renderLinks();

    await findLinkList();

    expect(getOpenLinkLabels()).toEqual(['View event Snare', 'View patrol Foot patrol', 'View event Carcass']);
    expect(screen.getByText('Loading more links')).toBeInTheDocument();
  });

  test('loads the older events, with the patrols among them, once the user scrolls to the end', async () => {
    jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
      return this.parentNode;
    });
    fetchSubjectReportedEvents.mockImplementation((_, { nextPageUrl }) => async () => (nextPageUrl
      ? { next: null, results: [makeEvent('Fence break', '2026-08-01T10:00:00Z')] }
      : { next: NEXT_PAGE_URL, results: events }));
    renderLinks();

    expect(await screen.findByRole('link', { name: 'View event Fence break' })).toBeVisible();
    expect(getOpenLinkLabels()).toEqual([
      'View event Snare',
      'View patrol Foot patrol',
      'View event Carcass',
      'View patrol Boat patrol',
      'View event Fence break',
      'View patrol Planned patrol',
    ]);
    expect(fetchSubjectReportedEvents)
      .toHaveBeenLastCalledWith('najin', expect.objectContaining({ nextPageUrl: NEXT_PAGE_URL }));
  });

  test('searches the events and patrols by the text the user types', async () => {
    renderLinks();

    await findLinkList();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search links' }), 'snare');

    await waitFor(() => expect(fetchSubjectReportedEvents)
      .toHaveBeenLastCalledWith('najin', expect.objectContaining({ searchText: 'snare' })));
    expect(fetchSubjectLedPatrols).toHaveBeenLastCalledWith('najin', expect.objectContaining({ searchText: 'snare' }));
    expect(track).toHaveBeenCalledWith('Search the links of a subject');
  });

  test('lists every link again at once when the user clears the search', async () => {
    renderLinks();

    await findLinkList();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search links' }), 'snare');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    await act(() => new Promise((resolve) => setTimeout(resolve, TEXT_FILTER_DEBOUNCE_DELAY * 2)));

    expect(screen.getByRole('searchbox', { name: 'Search links' })).toHaveValue('');
    expect(fetchSubjectReportedEvents)
      .not.toHaveBeenCalledWith('najin', expect.objectContaining({ searchText: 'snare' }));
    expect(track).toHaveBeenCalledWith('Clear the links search of a subject');
  });

  test('says so when no link matches the search', async () => {
    renderLinks();

    await findLinkList();
    events = [];
    patrols = [];
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search links' }), 'nothing');

    expect(await screen.findByText('No events or patrols match your search.')).toBeVisible();
  });

  test('says so when the subject has no links', async () => {
    events = [];
    patrols = [];
    renderLinks();

    expect(await screen.findByText('This subject hasn\'t reported events or led patrols.')).toBeVisible();
  });

  test('lets the user try again when the links could not be loaded', async () => {
    fetchSubjectLedPatrols.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    renderLinks();

    expect(await screen.findByText('The links couldn\'t be loaded.')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await findLinkList()).toBeVisible();
    expect(fetchSubjectReportedEvents).toHaveBeenCalledTimes(2);
  });

  test('lists the links of a search that failed once when they load on a later try', async () => {
    renderLinks();

    await findLinkList();
    fetchSubjectLedPatrols.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search links' }), 'snare');
    await screen.findByText('The links couldn\'t be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    await findLinkList();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search links' }), 'snare');

    await waitFor(() => expect(fetchSubjectLedPatrols).toHaveBeenCalledTimes(4));
    expect(await findLinkList()).toBeVisible();
    expect(screen.queryByText('The links couldn\'t be loaded.')).not.toBeInTheDocument();
  });

  test('lists only the events when the site turns patrols off', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT] = false;
    renderLinks();

    await findLinkList();

    expect(getOpenLinkLabels()).toEqual(['View event Snare', 'View event Carcass']);
    expect(fetchSubjectLedPatrols).not.toHaveBeenCalled();
  });

  test('lists only the events when the user may not read patrols', async () => {
    store.data.user.permissions = {};
    renderLinks();

    await findLinkList();

    expect(getOpenLinkLabels()).toEqual(['View event Snare', 'View event Carcass']);
    expect(fetchSubjectLedPatrols).not.toHaveBeenCalled();
  });

  test('lists only the patrols when the site turns events off', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
    renderLinks();

    await findLinkList();

    expect(getOpenLinkLabels())
      .toEqual(['View patrol Foot patrol', 'View patrol Boat patrol', 'View patrol Planned patrol']);
    expect(fetchSubjectReportedEvents).not.toHaveBeenCalled();
  });

  test('leaves out an event the next page repeats, as when a new event shifts the pages', async () => {
    jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
      return this.parentNode;
    });
    fetchSubjectReportedEvents.mockImplementation((_, { nextPageUrl }) => async () => (nextPageUrl
      ? { next: null, results: [events[1], makeEvent('Fence break', '2026-08-01T10:00:00Z')] }
      : { next: NEXT_PAGE_URL, results: events }));
    renderLinks();

    expect(await screen.findByRole('link', { name: 'View event Fence break' })).toBeVisible();
    expect(screen.getAllByRole('link', { name: 'View event Carcass' })).toHaveLength(1);
  });

  test('keeps the links it loaded and offers a retry at the end when the older events could not be loaded', async () => {
    jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
      return this.parentNode;
    });
    fetchSubjectReportedEvents.mockImplementation((_, { nextPageUrl }) => async () => {
      if (nextPageUrl) {
        throw new Error('Network error');
      }
      return { next: NEXT_PAGE_URL, results: events };
    });
    renderLinks();

    expect(await screen.findByRole('alert')).toHaveTextContent('More links couldn\'t be loaded.');
    expect(getOpenLinkLabels()).toEqual(['View event Snare', 'View patrol Foot patrol', 'View event Carcass']);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
    expect(fetchSubjectReportedEvents).toHaveBeenCalledTimes(2);
  });

  test('announces the older events loading once the user tries again after they could not be loaded', async () => {
    jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
      return this.parentNode;
    });
    fetchSubjectReportedEvents.mockImplementation((_, { nextPageUrl }) => async () => {
      if (nextPageUrl) {
        throw new Error('Network error');
      }
      return { next: NEXT_PAGE_URL, results: events };
    });
    renderLinks();
    const retryButton = await screen.findByRole('button', { name: 'Try again' });
    fetchSubjectReportedEvents.mockImplementation(() => () => new Promise(() => {}));

    await userEvent.click(retryButton);

    expect(announce).toHaveBeenCalledWith('Loading more links', { delay: LOADING_ANNOUNCEMENT_DELAY });
  });

  test('withdraws the announcement of the older events loading once they load', async () => {
    const cancelAnnouncement = jest.fn();
    announce.mockReturnValue(cancelAnnouncement);
    jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
      return this.parentNode;
    });
    fetchSubjectReportedEvents.mockImplementation((_, { nextPageUrl }) => async () => (nextPageUrl
      ? { next: NEXT_PAGE_URL, results: [makeEvent('Fence break', '2026-08-01T10:00:00Z')] }
      : { next: NEXT_PAGE_URL, results: events }));
    renderLinks();

    expect(await screen.findByRole('link', { name: 'View event Fence break' })).toBeVisible();
    expect(announce).toHaveBeenCalledWith('Loading more links', { delay: LOADING_ANNOUNCEMENT_DELAY });
    await waitFor(() => expect(cancelAnnouncement).toHaveBeenCalled());
  });

  test('loads the older events when the user tries again after they could not be loaded', async () => {
    jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
      return this.parentNode;
    });
    fetchSubjectReportedEvents.mockImplementation((_, { nextPageUrl }) => async () => {
      if (nextPageUrl) {
        throw new Error('Network error');
      }
      return { next: NEXT_PAGE_URL, results: events };
    });
    renderLinks();
    const retryButton = await screen.findByRole('button', { name: 'Try again' });
    fetchSubjectReportedEvents.mockImplementation(() => async () => ({
      next: null,
      results: [makeEvent('Fence break', '2026-08-01T10:00:00Z')],
    }));

    await userEvent.click(retryButton);

    expect(await screen.findByRole('link', { name: 'View event Fence break' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getOpenLinkLabels()[0]).toBe('View event Snare');
  });
});
