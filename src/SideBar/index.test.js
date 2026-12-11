import { useContext } from 'react';
import { http, HttpResponse } from 'msw/http';
import { Provider } from 'react-redux';
import { setupServer } from 'msw/node';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { act, createEvent, fireEvent, render, screen, waitFor, within } from '../test-utils';
import AtlasToolsProvider, { AtlasToolsContext } from '../AtlasTools';
import {
  BREAKPOINTS,
  FIRST_HISTORY_ENTRY_STATE_KEY,
  NAVIGATION_MENU_BUTTON_ID,
  NAVIGATION_MENU_ID,
  PERMISSION_KEYS,
  PERMISSIONS,
  PREVIEW_FEATURES,
  SIDEBAR_PANEL_TITLE_ID,
  SYSTEM_CONFIG_FLAGS,
} from '../constants';
import { createAnimatedMapMock, createMapMock } from '../__test-helpers/mocks';
import { EVENT_API_URL, EVENTS_API_URL } from '../ducks/events';
import eventCategories from '../__test-helpers/fixtures/event-categories';
import { events, eventWithPoint } from '../__test-helpers/fixtures/events';
import { eventTypes } from '../__test-helpers/fixtures/event-types';
import { fetchPatrols, PATROLS_API_URL } from '../ducks/patrols';
import { INITIAL_FILTER_STATE } from '../ducks/patrol-filter';
import { INITIAL_GEAR_STATE } from '../ducks/gear';
import { INITIAL_PATROLS_STATE } from '../ducks/patrols';
import { MapContext } from '../MapContext';
import { markFeatureTipSeen } from '../ducks/user-preferences';
import mockPatrolData from '../__test-helpers/fixtures/patrols';
import MockSocketProvider, { mockedSocket } from '../__test-helpers/MockSocketContext';
import { mockStore } from '../__test-helpers/MockStore';
import patrols from '../__test-helpers/fixtures/patrols';
import patrolTypes from '../__test-helpers/fixtures/patrol-types';
import { report } from '../__test-helpers/fixtures/reports';
import { SET_FEED_TABLE_VIEW, setFeedTableView } from '../ducks/feed-table-view';
import { addOtusUnreadThread, clearOtusUnreadThreads } from '../ducks/otus-unread-threads';
import { addUpdatedEvent, clearUpdatedEvents } from '../ducks/updated-events';
import { SET_IS_NAVIGATION_MENU_EXPANDED, setIsNavigationMenuExpanded } from '../ducks/side-bar';
import useNavigate from '../hooks/useNavigate';

import SideBar, { FOCUS_OTUS_INPUT_STATE_KEY, OTUS_TIP_KEY } from './';

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useLocation: jest.fn(),
}));

jest.mock('../ducks/patrols', () => ({
  ...jest.requireActual('../ducks/patrols'),
  fetchPatrols: jest.fn(),
}));

jest.mock('../hooks/useNavigate', () => jest.fn());

jest.mock('../PatrolDetailView', () => {
  const MockPatrolDetailView = () => <div data-testid="patrolDetailView" />;

  return MockPatrolDetailView;
});
let mockRecordTitleDelayMs = null;
jest.mock('./EventsManager', () => {
  const { useEffect, useState } = jest.requireActual('react');

  const MockEventsManager = () => {
    const [isRecordLoaded, setIsRecordLoaded] = useState(false);

    useEffect(() => {
      if (mockRecordTitleDelayMs !== null) {
        const timeoutId = setTimeout(() => setIsRecordLoaded(true), mockRecordTitleDelayMs);

        return () => clearTimeout(timeoutId);
      }
    }, []);

    return <div data-testid="eventsManager">
      {isRecordLoaded && <h2 data-sidebar-panel-title tabIndex={-1}>Record title</h2>}
    </div>;
  };

  return MockEventsManager;
});
jest.mock('./GearTab', () => {
  const MockGearTab = () => <div data-testid="gearTab" />;

  return MockGearTab;
});
jest.mock('./GlobalMenu', () => {
  const MockGlobalMenu = (props) => <div data-testid="globalMenu" {...props} />;

  return MockGlobalMenu;
});
jest.mock('./MapLayersTab', () => {
  const MockMapLayersTab = () => <div data-testid="mapLayersTab" />;

  return MockMapLayersTab;
});
jest.mock('./PatrolsFeed', () => {
  const MockPatrolsFeed = () => <div data-testid="patrolsFeed" />;

  return MockPatrolsFeed;
});
jest.mock('./PatrolsManager', () => {
  const MockPatrolsManager = () => <div data-testid="patrolsManager" />;

  return MockPatrolsManager;
});
jest.mock('./SettingsPane', () => {
  const MockSettingsPane = () => <div data-testid="settingsPane" />;

  return MockSettingsPane;
});
jest.mock('./SubjectsManager', () => {
  const MockSubjectsManager = () => <div data-testid="subjectsManager" />;

  return MockSubjectsManager;
});

const eventFeedResponse = { data: { results: events, next: null, count: events.length, page: 1 } };

const server = setupServer(
  http.get(EVENTS_API_URL, () => {
    return HttpResponse.json(eventFeedResponse);
  }),
  http.get(`${EVENT_API_URL}:id`, () => {
    return HttpResponse.json({ data: eventWithPoint });
  }),
  http.get(PATROLS_API_URL, () => {
    return HttpResponse.json({ data: { results: mockPatrolData } });
  }),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('SideBar', () => {
  let fetchPatrolsMock, map, navigate, store, useLocationMock, useNavigateMock;
  beforeEach(() => {
    fetchPatrolsMock = jest.fn(() => () => ({ request: Promise.resolve() }));
    fetchPatrols.mockImplementation(fetchPatrolsMock);
    useLocationMock = jest.fn((() => ({ pathname: '/events' })));
    useLocation.mockImplementation(useLocationMock);
    navigate = jest.fn();
    useNavigateMock = jest.fn(() => navigate);
    useNavigate.mockImplementation(useNavigateMock);

    map = createMapMock();

    store = {
      data: {
        analyzerFeatures: { data: [] },
        eventFilter: {
          filter: {
            date_range: { lower: null, upper: null },
            event_type: [],
            event_category: [],
            text: '',
            duration: null,
            priority: [],
            reported_by: [],
          },
        },
        eventSchemas: {},
        eventStore: {},
        eventCategories,
        eventTypes,
        featureSets: { data: [] },
        feedEvents: { results: [] },
        gear: { ...INITIAL_GEAR_STATE },
        mapLayerFilter: { text: '', hiddenAnalyzerIDs: [] },
        patrolFilter: {
          filter: {
            date_range: { lower: null, upper: null },
            patrols_overlap_daterange: false,
            patrol_type: [],
            text: '',
            tracked_by: [],
          },
          status: INITIAL_FILTER_STATE.status,
        },
        patrolStore: patrols.reduce((accumulator, patrol) => ({ ...accumulator, [patrol.id]: patrol }), {}),
        patrols: INITIAL_PATROLS_STATE,
        patrolTypes,
        subjectGroups: [],
        subjectStore: {},
        token: { access_token: 'token' },
        user: {
          permissions: {
            [PERMISSION_KEYS.EVENTS]: [PERMISSIONS.READ, PERMISSIONS.CREATE],
            [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.READ, PERMISSIONS.CREATE],
          }
        },
      },
      view: {
        modals: { canShowModals: true, modals: [] },
        otusUnreadThreads: { threadIds: [] },
        updatedEvents: { eventIds: [] },
        userPreferences: {},
        sideBar: { isNavigationMenuExpanded: false, showSideBar: true },
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
          [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
          [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
          [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
          [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
          userConfigLoaded: true,
        },
      },
    };
  });

  const sideBarTree = (mockedStore) => <Provider store={mockedStore}>
    <MockSocketProvider>
      <MapContext.Provider value={map}>
        <AtlasToolsProvider>
          <SideBar />
        </AtlasToolsProvider>
      </MapContext.Provider>
    </MockSocketProvider>
  </Provider>;

  const renderSideBar = (mockedStore = mockStore(store)) => render(sideBarTree(mockedStore));

  const dispatchOtusReplyMessage = (otusFrameWindow, threadId) => act(() => window.dispatchEvent(
    new MessageEvent('message', {
      data: { thread_id: threadId, type: 'otus:reply' },
      origin: 'https://otus.example.com',
      source: otusFrameWindow,
    })
  ));

  test('shows the events tab if user has permissions', async () => {
    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).toBeVisible();
  });

  test('lists the tab links in a labeled navigation landmark that leaves out the tab content', async () => {
    renderSideBar();

    const navigation = screen.getByRole('navigation', { name: 'Sidebar tabs' });
    const tabListItems = within(within(navigation).getByRole('list')).getAllByRole('listitem');

    expect(tabListItems.map((tabListItem) => within(tabListItem).getByRole('link')))
      .toEqual(within(navigation).getAllByRole('link'));
    expect(tabListItems).toHaveLength(4);
    expect(navigation).not.toContainElement(screen.getByTestId('sideBar-tab'));
  });

  test('keeps the sidebar out of keyboard reach while it is hidden', async () => {
    store.view.sideBar.showSideBar = false;
    renderSideBar();

    expect(screen.getByRole('navigation', { name: 'Sidebar tabs' }).closest('[inert]')).not.toBeNull();
  });

  test('keeps the sidebar within keyboard reach while it is shown', async () => {
    renderSideBar();

    expect(screen.getByRole('navigation', { name: 'Sidebar tabs' }).closest('[inert]')).toBeNull();
  });

  test('does not show the events tab if events are not enabled', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
    renderSideBar();

    expect(screen.queryByRole('link', { name: 'Events' })).toBeNull();
  });

  test('marks the events tab as the current page', async () => {
    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Patrols' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Map Layers' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  test('adds an event updated through the socket while the sidebar is closed', () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);
    act(() => mockedSocket.socketClient.emit('update_event', { event_id: 'event-1', matches_current_filter: true }));

    expect(mockedStore.getActions()).toContainEqual(addUpdatedEvent('event-1'));
  });

  test('adds an event updated through the socket while another tab is open', () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);
    act(() => mockedSocket.socketClient.emit('update_event', { event_id: 'event-1', matches_current_filter: true }));

    expect(mockedStore.getActions()).toContainEqual(addUpdatedEvent('event-1'));
  });

  test('adds an event updated through the socket while an event detail view is open', () => {
    useLocationMock = jest.fn((() => ({ pathname: `/events/${report.id}` })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);
    act(() => mockedSocket.socketClient.emit('update_event', { event_id: 'event-1', matches_current_filter: true }));

    expect(mockedStore.getActions()).toContainEqual(addUpdatedEvent('event-1'));
  });

  test('adds an event created through the socket', () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);
    act(() => mockedSocket.socketClient.emit('new_event', { event_id: 'event-1', matches_current_filter: true }));

    expect(mockedStore.getActions()).toContainEqual(addUpdatedEvent('event-1'));
  });

  test('does not add an event that does not match the current filter', () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);
    act(() => mockedSocket.socketClient.emit('update_event', { event_id: 'event-1', matches_current_filter: false }));

    expect(mockedStore.getActions()).not.toContainEqual(addUpdatedEvent('event-1'));
  });

  test('does not add an event updated through the socket while the Events tab shows the feed', () => {
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);
    act(() => mockedSocket.socketClient.emit('update_event', { event_id: 'event-1', matches_current_filter: true }));
    act(() => mockedSocket.socketClient.emit('new_event', { event_id: 'event-2', matches_current_filter: true }));

    expect(mockedStore.getActions()).not.toContainEqual(addUpdatedEvent('event-1'));
    expect(mockedStore.getActions()).not.toContainEqual(addUpdatedEvent('event-2'));
  });

  test('keeps its socket subscriptions while the user switches tabs', () => {
    const socketOnSpy = jest.spyOn(mockedSocket, 'on');
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);

    const { rerender } = renderSideBar();
    useLocationMock = jest.fn((() => ({ pathname: '/patrols' })));
    useLocation.mockImplementation(useLocationMock);
    rerender(sideBarTree(mockStore(store)));

    expect(socketOnSpy).toHaveBeenCalledTimes(2);

    socketOnSpy.mockRestore();
  });

  test('badges the Events tab with its updated events, naming the link with the count', () => {
    store.view.updatedEvents = { eventIds: ['event-1', 'event-2'] };
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    const eventsLink = screen.getByRole('link', { name: 'Events, 2 new or updated' });

    expect(within(eventsLink).getByTestId('badgeIcon')).toHaveTextContent('2');
  });

  test('announces the updated event count when it goes up', () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);

    const { rerender } = renderSideBar();
    rerender(sideBarTree(mockStore({ ...store, view: { ...store.view, updatedEvents: { eventIds: ['event-1'] } } })));

    expect(screen.getByText('Events, 1 new or updated', { selector: '[role="status"]' })).toBeInTheDocument();
  });

  test('still announces the updated event count while the sidebar is hidden', () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    store.view.sideBar.showSideBar = false;

    const { rerender } = renderSideBar();
    rerender(sideBarTree(mockStore({ ...store, view: { ...store.view, updatedEvents: { eventIds: ['event-1'] } } })));

    expect(screen.getByText('Events, 1 new or updated', { selector: '[role="status"]' }).closest('[inert]'))
      .toBeNull();
  });

  test('shows the patrols tab if user has permissions', async () => {
    renderSideBar();

    expect(screen.getByRole('link', { name: 'Patrols' })).toBeVisible();
  });

  test('does not show the patrols tab if user has not permissions', async () => {
    store.data.user.permissions = {};
    renderSideBar();

    expect(screen.queryByRole('link', { name: 'Patrols' })).toBeNull();
  });

  test('marks the patrols tab as the current page', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Map Layers' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  test('marks the patrols tab as the current page in a patrol detail view', async () => {
    useLocationMock = jest.fn((() => ({ pathname: `/patrols/${patrols[0].id}` })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('aria-current', 'page');
  });

  test('shows the subjects tab when subjects and subject schemas are enabled', async () => {
    store.view.systemConfig.previewFeatures = { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true };

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Subjects' })).toBeVisible();
  });

  test('does not show the subjects tab when subject schemas are disabled', async () => {
    renderSideBar();

    expect(screen.queryByRole('link', { name: 'Subjects' })).toBeNull();
  });

  test('marks the subjects tab as the current page', async () => {
    store.view.systemConfig.previewFeatures = { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true };
    useLocationMock = jest.fn((() => ({ pathname: '/subjects' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Subjects' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  test('marks the subjects tab as the current page in a subject group page', async () => {
    store.view.systemConfig.previewFeatures = { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true };
    useLocationMock = jest.fn((() => ({ pathname: '/subjects/groups/group-id' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Subjects' })).toHaveAttribute('aria-current', 'page');
  });

  test('marks the gear tab as the current page', async () => {
    store.data.gear = { ...INITIAL_GEAR_STATE, hasGear: true };
    useLocationMock = jest.fn((() => ({ pathname: '/gear' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Gear' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  test('shows the map layers tab if at least one layer is enabled in the system configuration', async () => {
    renderSideBar();

    expect(screen.getByRole('link', { name: 'Map Layers' })).toBeVisible();
  });

  test('does not show the map layers tab if all layers are disabled in the system configuration', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS] = false;
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES] = false;
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS] = false;
    renderSideBar();

    expect(screen.queryByRole('link', { name: 'Map Layers' })).toBeNull();
  });

  test('marks the map layers tab as the current page', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/layers' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Patrols' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Map Layers' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  test('shows the Otus tab when an Otus URL is configured', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Atlas' })).toBeVisible();
  });

  test('does not show the Otus tab when there is no Otus URL in the store', async () => {
    renderSideBar();

    expect(screen.queryByRole('link', { name: 'Atlas' })).toBeNull();
  });

  test('links the Otus tab to /atlas', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    renderSideBar();

    expect(screen.getByRole('link', { name: 'Atlas' })).toHaveAttribute('href', '/atlas');
  });

  test('marks the Otus tab as the current page', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Atlas' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  test('keeps the Otus frame mounted when navigating to another tab', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    const { rerender } = renderSideBar();

    const otusFrame = screen.getByTitle('Atlas chat');

    expect(screen.getByRole('region', { name: 'Atlas' })).toHaveClass('active');

    useLocationMock = jest.fn((() => ({ pathname: '/events' })));
    useLocation.mockImplementation(useLocationMock);

    rerender(sideBarTree(mockStore(store)));

    expect(screen.getByTitle('Atlas chat')).toBe(otusFrame);
    expect(otusFrame).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Atlas' })).not.toHaveClass('active');
  });

  describe('Otus tip', () => {
    let navigationMenuButton;
    beforeEach(() => {
      store.view.systemConfig.otusUrl = 'https://otus.example.com';

      navigationMenuButton = document.createElement('button');
      navigationMenuButton.id = NAVIGATION_MENU_BUTTON_ID;
      document.body.appendChild(navigationMenuButton);
    });

    afterEach(() => {
      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = true;
      navigationMenuButton.remove();
    });

    test('moves focus into Atlas when it opens from Try it', () => {
      useLocation.mockImplementation(jest.fn(() => ({
        pathname: '/atlas',
        state: { [FOCUS_OTUS_INPUT_STATE_KEY]: true },
      })));

      renderSideBar();

      expect(screen.getByTestId('otusTab-frameWrapper')).toHaveFocus();
    });

    test('does not move focus into Atlas when it opens another way', () => {
      useLocation.mockImplementation(jest.fn(() => ({ pathname: '/atlas' })));

      renderSideBar();

      expect(screen.getByTestId('otusTab-frameWrapper')).not.toHaveFocus();
    });

    test('introduces Atlas beside its link the first time', async () => {
      renderSideBar();

      expect(await screen.findByRole('dialog', { name: 'Meet Atlas' })).toBeVisible();
      expect(screen.getByTestId('featureTip-popover')).toBeInTheDocument();
      expect(screen.getByText('New in beta')).toBeVisible();
      expect(screen.getByText('Hey Atlas!')).toBeVisible();
      expect(screen.getByText("I'm here to help. What are you looking at today?")).toBeVisible();
    });

    test('renders outside the navigation menu, right after it', async () => {
      renderSideBar();

      const dialog = await screen.findByRole('dialog', { name: 'Meet Atlas' });

      expect(screen.getByRole('navigation')).not.toContainElement(dialog);
      expect(screen.getByRole('link', { name: 'Settings' }).compareDocumentPosition(dialog))
        .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(screen.getByTestId('sideBar-tab').compareDocumentPosition(dialog))
        .toBe(Node.DOCUMENT_POSITION_PRECEDING);
    });

    test('opens Atlas from its Try it button and counts as seen', async () => {
      const mockedStore = mockStore(store);
      renderSideBar(mockedStore);

      await userEvent.click(await screen.findByRole('button', { name: 'Try it' }));

      expect(navigate).toHaveBeenCalledWith('/atlas', { state: { [FOCUS_OTUS_INPUT_STATE_KEY]: true } });
      expect(mockedStore.getActions()).toContainEqual(markFeatureTipSeen(OTUS_TIP_KEY));
    });

    test('opens Atlas when the user clicks its animation', async () => {
      renderSideBar();

      await userEvent.click(await screen.findByText('Hey Atlas!'));

      expect(navigate).toHaveBeenCalledWith('/atlas', { state: { [FOCUS_OTUS_INPUT_STATE_KEY]: true } });
    });

    test('names its animation as an example, without making it a button', async () => {
      renderSideBar();

      expect(await screen.findByRole('group', { name: 'Example conversation with Atlas' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Open Atlas' })).not.toBeInTheDocument();
    });

    test('is not shown while a modal is open', () => {
      store.view.modals.modals = [{ id: 'alerts' }];

      renderSideBar();

      expect(screen.queryByRole('dialog', { name: 'Meet Atlas' })).not.toBeInTheDocument();
    });

    test('returns focus to the top bar menu button when dismissed on small layouts', async () => {
      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;
      renderSideBar();

      await userEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));

      expect(navigationMenuButton).toHaveFocus();
    });

    test('counts as seen and returns focus to the Atlas link when dismissed', async () => {
      const mockedStore = mockStore(store);
      renderSideBar(mockedStore);

      await userEvent.click(await screen.findByRole('button', { name: 'Dismiss tip' }));

      expect(mockedStore.getActions()).toContainEqual(markFeatureTipSeen(OTUS_TIP_KEY));
      expect(navigate).not.toHaveBeenCalled();
      expect(screen.getByRole('link', { name: 'Atlas' })).toHaveFocus();
    });

    test('does not render once it was seen', () => {
      store.view.userPreferences.seenFeatureTips = { [OTUS_TIP_KEY]: true };

      renderSideBar();

      expect(screen.queryByRole('dialog', { name: 'Meet Atlas' })).not.toBeInTheDocument();
    });

    test('is not shown, and counts as seen, while the Otus tab is open', () => {
      useLocation.mockImplementation(jest.fn(() => ({ pathname: '/atlas' })));
      const mockedStore = mockStore(store);

      renderSideBar(mockedStore);

      expect(screen.queryByRole('dialog', { name: 'Meet Atlas' })).not.toBeInTheDocument();
      expect(mockedStore.getActions()).toContainEqual(markFeatureTipSeen(OTUS_TIP_KEY));
    });

    test('is not shown, and does not count as seen, while the side bar is hidden', () => {
      store.view.sideBar.showSideBar = false;
      const mockedStore = mockStore(store);

      renderSideBar(mockedStore);

      expect(screen.queryByRole('dialog', { name: 'Meet Atlas' })).not.toBeInTheDocument();
      expect(mockedStore.getActions()).not.toContainEqual(markFeatureTipSeen(OTUS_TIP_KEY));
    });

    test('is not shown while the navigation menu is expanded', () => {
      store.view.sideBar.isNavigationMenuExpanded = true;

      renderSideBar();

      expect(screen.queryByRole('dialog', { name: 'Meet Atlas' })).not.toBeInTheDocument();
    });

    test('floats as a box without a pointer on small layouts', () => {
      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;

      renderSideBar();

      expect(screen.getByRole('dialog', { name: 'Meet Atlas' })).toBeVisible();
      expect(screen.getByTestId('featureTip-box')).toBeInTheDocument();
    });
  });

  test('navigates home when the user clicks the active Otus tab link', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    await userEvent.click(screen.getByRole('link', { name: 'Atlas' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/');
  });

  test('leaves a modified click on the active Otus tab link to the browser', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);
    const user = userEvent.setup();

    renderSideBar();

    await user.keyboard('{Meta>}');
    await user.click(screen.getByRole('link', { name: 'Atlas' }));
    await user.keyboard('{/Meta}');

    expect(navigate).not.toHaveBeenCalledWith('/');
  });

  test('adds the thread of a reply that lands while the Otus tab is closed', () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    const { rerender } = renderSideBar();

    const otusFrameWindow = screen.getByTitle('Atlas chat').contentWindow;

    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    rerender(sideBarTree(mockedStore));

    dispatchOtusReplyMessage(otusFrameWindow, 'thread-1');

    expect(mockedStore.getActions()).toContainEqual(addOtusUnreadThread('thread-1'));
  });

  test('does not add the thread of a reply that lands while the Otus tab is open', () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);

    dispatchOtusReplyMessage(screen.getByTitle('Atlas chat').contentWindow, 'thread-1');

    expect(mockedStore.getActions()).not.toContainEqual(addOtusUnreadThread('thread-1'));
  });

  test('badges the Otus tab with its unread threads, naming the link with the count', () => {
    store.view.otusUnreadThreads = { threadIds: ['thread-1', 'thread-2'] };
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    const otusLink = screen.getByRole('link', { name: 'Atlas, 2 unread conversations' });

    expect(within(otusLink).getByTestId('badgeIcon')).toHaveTextContent('2');
  });

  test('clears the Otus unread threads when the Otus tab is opened', () => {
    store.view.otusUnreadThreads = { threadIds: ['thread-1'] };
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);

    expect(mockedStore.getActions()).toContainEqual(clearOtusUnreadThreads());
  });

  test('does not clear the Otus unread threads while the Otus tab is closed', () => {
    store.view.otusUnreadThreads = { threadIds: ['thread-1'] };
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);

    expect(mockedStore.getActions()).not.toContainEqual(clearOtusUnreadThreads());
  });

  test('announces the Otus unread count when it goes up', () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);

    const { rerender } = renderSideBar();
    rerender(sideBarTree(mockStore({
      ...store,
      view: { ...store.view, otusUnreadThreads: { threadIds: ['thread-1'] } },
    })));

    expect(screen.getByText('Atlas, 1 unread conversation', { selector: '[role="status"]' })).toBeInTheDocument();
  });

  test('does not announce the Otus unread count restored with the page', () => {
    store.view.otusUnreadThreads = { threadIds: ['thread-1'] };
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByText('Atlas, 1 unread conversation', { selector: '[role="status"]' })).toBeNull();
  });

  test('does not navigate home when the user clicks the Events tab link from an event detail view', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/events/some-id' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    await userEvent.click(screen.getByRole('link', { name: 'Events' }));

    expect(navigate).not.toHaveBeenCalledWith('/');
  });

  test('marks the settings tab as the current page', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/settings' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Patrols' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Map Layers' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
  });

  test('shows the Add Report button in the events tab', async () => {
    renderSideBar();

    expect(screen.getByRole('button', { name: 'Create Event' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Go Back' })).toBeNull();
  });

  test('does not show the default header in the event detail view', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/events/new' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Event' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go Back' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Events' })).toBeNull();
  });

  test('shows the Add Patrol button in the patrols tab', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Patrol' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Go Back' })).toBeNull();
  });

  test('shows the back button in the patrol detail view', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols/new' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Patrol' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeVisible();
  });

  test('shows the back button in a nested patrol detail view', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols/abc/legs/def' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Patrol' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeVisible();
  });

  test('does not show the default header if a patrol item is active', async () => {
    store.view.systemConfig.previewFeatures = { [PREVIEW_FEATURES.PATROL_SCHEMAS]: true };
    useLocationMock = jest.fn((() => ({ pathname: '/patrols/123' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Patrol' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go Back' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Patrols' })).toBeNull();
  });

  test('does not show add or back buttons in the map layers tab', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/layers' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Event' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create Patrol' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go Back' })).toBeNull();
  });

  test('does not show add or back buttons in the settings tab', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/settings' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(screen.queryByRole('button', { name: 'Create Event' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create Patrol' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go Back' })).toBeNull();
  });

  test('navigates to current tab from the back button of the first entry, after Atlas replaced it', async () => {
    useLocationMock = jest.fn((() => ({
      key: 'a1b2c3',
      pathname: '/patrols/123',
      state: { [FIRST_HISTORY_ENTRY_STATE_KEY]: true },
    })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    await userEvent.click(screen.getByRole('button', { name: 'Go Back' }));

    expect(navigate).toHaveBeenCalledWith('/patrols');
  });

  test('navigates to current tab when user clicks the back button in the patrol detail view and location.key is default', async () => {
    useLocationMock = jest.fn((() => ({
      pathname: '/patrols/123',
      key: 'default',
      state: null
    })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Go Back' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/patrols');
  });

  test('navigates to current tab when user clicks the back button in the patrol detail view and location.state.comesFromLogin is true', async () => {
    useLocationMock = jest.fn((() => ({
      pathname: '/patrols/123',
      key: 'abc123',
      state: { comesFromLogin: true }
    })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Go Back' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/patrols');
  });

  test('navigates to current tab when user clicks the back button in the patrol detail view and location.state.comesFromLngLatRedirection is true', async () => {
    useLocationMock = jest.fn((() => ({
      pathname: '/patrols/123',
      key: 'abc123',
      state: { comesFromLngLatRedirection: true }
    })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Go Back' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/patrols');
  });

  test('navigates back when user clicks the back button in the patrol detail view and none of the special conditions are met', async () => {
    useLocationMock = jest.fn((() => ({
      pathname: '/patrols/123',
      key: 'abc123',
      state: null
    })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Go Back' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(-1);
  });

  test('sets the tab title for the Events tab', async () => {
    renderSideBar();

    expect(screen.getByRole('heading')).toHaveTextContent('Events');
  });

  test('sets the tab title for the Patrols tab', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/patrols' })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    expect(screen.getByRole('heading')).toHaveTextContent('Patrols');
  });

  test('names the panel focus can move to', async () => {
    renderSideBar();

    expect(screen.getByRole('region', { name: 'Sidebar' })).toHaveAttribute('tabindex', '-1');
  });

  test('does not name the panel as a landmark while the sidebar is closed', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    expect(screen.queryByRole('region', { name: 'Sidebar' })).not.toBeInTheDocument();
    expect(screen.getByTestId('sideBar-tab')).not.toHaveAttribute('aria-label');
    expect(screen.getByTestId('sideBar-tab')).not.toHaveAttribute('role');
  });

  test('lets focus move to the tab title, by its shared id', async () => {
    renderSideBar();

    expect(screen.getByRole('heading', { name: 'Events' })).toHaveAttribute('id', SIDEBAR_PANEL_TITLE_ID);
    expect(screen.getByRole('heading', { name: 'Events' })).toHaveAttribute('data-sidebar-panel-title', 'true');
    expect(screen.getByRole('heading', { name: 'Events' })).toHaveAttribute('tabindex', '-1');
  });

  test('sets the tab title for the Map Layers tab', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/layers' })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    expect(screen.getByRole('heading')).toHaveTextContent('Map Layers');
  });

  test('does not show the default header for the Otus tab', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Atlas');
  });

  test('sets the tab title for the Settings tab', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/settings' })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    expect(screen.getByRole('heading')).toHaveTextContent('Settings');
  });

  test('does not show the tab header when no tab is open', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/' })));
    useLocation.mockImplementation(useLocationMock);
    renderSideBar();

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Close sidebar' })).toBeNull();
  });

  test('closes the sidebar tabs with a link to the root route', async () => {
    renderSideBar();

    expect(screen.getByRole('link', { name: 'Close sidebar' })).toHaveAttribute('href', '/');
  });

  test('redirects to events path when legacy reports URL is accessed and events are enabled', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/reports' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/events', { replace: true });
  });

  test('redirects to home when legacy reports URL is accessed and events are not enabled', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
    useLocationMock = jest.fn((() => ({ pathname: '/reports' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  test('navigates to home when current tab is not in enabled tab keys', async () => {
    store.data.user.permissions = {};
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
    useLocationMock = jest.fn((() => ({ pathname: '/events' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  test('does not navigate to home when current tab is in enabled tab keys', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/events' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();
  });

  test('does not navigate to home when the current tab is otus and the tab is enabled', async () => {
    store.view.systemConfig.otusUrl = 'https://otus.example.com';
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();
  });

  test('does not redirect away from /atlas while the signed-in status is still loading', async () => {
    store.view.systemConfig.userConfigLoaded = false;
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();
  });

  test('redirects from /atlas to home when the signed-in status has no Otus URL', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  test('clears the updated events when the Events tab shows the feed', () => {
    store.view.updatedEvents = { eventIds: ['event-1'] };
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);

    expect(mockedStore.getActions()).toContainEqual(clearUpdatedEvents());
  });

  test('does not clear the updated events while an event detail view is open', () => {
    store.view.updatedEvents = { eventIds: ['event-1'] };
    useLocationMock = jest.fn((() => ({ pathname: `/events/${report.id}` })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);

    expect(mockedStore.getActions()).not.toContainEqual(clearUpdatedEvents());
  });

  test('does not clear the updated events while another tab is open', () => {
    store.view.updatedEvents = { eventIds: ['event-1'] };
    useLocationMock = jest.fn((() => ({ pathname: '/patrols' })));
    useLocation.mockImplementation(useLocationMock);
    const mockedStore = mockStore(store);

    renderSideBar(mockedStore);

    expect(mockedStore.getActions()).not.toContainEqual(clearUpdatedEvents());
  });

  test('does not redirect away from /gear while the initial gear list is still loading', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/gear' })));
    useLocation.mockImplementation(useLocationMock);
    store.data.gear = {
      ...INITIAL_GEAR_STATE,
      initialLoadInProgress: true,
      loading: true,
    };

    renderSideBar();

    expect(navigate).not.toHaveBeenCalled();
  });

  test('redirects from /gear to home when the gear endpoint is unavailable', async () => {
    store.data.gear = { ...INITIAL_GEAR_STATE, gearEndpointUnavailable: true };
    useLocationMock = jest.fn((() => ({ pathname: '/gear' })));
    useLocation.mockImplementation(useLocationMock);

    renderSideBar();

    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  test('redirects from /gear to home when the gear list has loaded and is empty', async () => {
    useLocationMock = jest.fn((() => ({ pathname: '/gear' })));
    useLocation.mockImplementation(useLocationMock);
    store.data.gear = {
      ...INITIAL_GEAR_STATE,
      hasGear: false,
      initialLoadInProgress: false,
      loading: false,
    };

    renderSideBar();

    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  describe('closing', () => {
    let routerNavigate;

    const RouterNavigateCapture = () => {
      routerNavigate = jest.requireActual('react-router').useNavigate();

      return null;
    };

    const renderOpenSideBar = (initialEntry = '/settings', mockedStore = mockStore(store)) => render(
      <Provider store={mockedStore}>
        <MockSocketProvider>
          <MapContext.Provider value={map}>
            <RouterNavigateCapture />

            <SideBar />
          </MapContext.Provider>
        </MockSocketProvider>
      </Provider>,
      { initialEntries: [initialEntry] }
    );

    const navigateTo = (pathname) => act(() => routerNavigate(pathname));

    const fireTransformTransitionEnd = (element) => {
      const transitionEndEvent = createEvent.transitionEnd(element);
      Object.defineProperty(transitionEndEvent, 'propertyName', { value: 'transform' });

      fireEvent(element, transitionEndEvent);
    };

    beforeEach(() => {
      useLocation.mockImplementation(jest.requireActual('react-router').useLocation);
    });

    test('keeps the tab content and header while the sidebar slides out', () => {
      renderOpenSideBar();

      navigateTo('/');

      expect(screen.getByTestId('settingsPane')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
      expect(screen.getByTestId('sideBar-tab')).toHaveAttribute('inert');
    });

    test('unmounts the tab content once the slide out transition ends', () => {
      renderOpenSideBar();

      navigateTo('/');
      fireTransformTransitionEnd(screen.getByTestId('sideBar-tab'));

      expect(screen.queryByTestId('settingsPane')).toBeNull();
      expect(screen.queryByRole('heading', { name: 'Settings' })).toBeNull();
    });

    test('keeps the tab content when a transition inside the tab ends', () => {
      renderOpenSideBar();

      navigateTo('/');
      fireTransformTransitionEnd(screen.getByTestId('settingsPane'));

      expect(screen.getByTestId('settingsPane')).toBeInTheDocument();
    });

    test('unmounts the tab content after a delay when the transition end never fires', async () => {
      renderOpenSideBar();

      navigateTo('/');

      await waitFor(() => expect(screen.queryByTestId('settingsPane')).toBeNull());
    });

    test('keeps the table view of the feed while the sidebar slides out', () => {
      store.view.feedTableView = { events: true };
      render(
        <Provider store={mockStore(store)}>
          <MockSocketProvider>
            <MapContext.Provider value={map}>
              <RouterNavigateCapture />

              <SideBar />
            </MapContext.Provider>
          </MockSocketProvider>
        </Provider>,
        { initialEntries: ['/events'] }
      );

      navigateTo('/');

      expect(screen.getByTestId('sideBar-tab').parentElement).toHaveClass('tableView');
      expect(screen.getByRole('button', { name: 'Show as list' })).toBeInTheDocument();
    });

    test('slides out at the detail view\'s width from an event opened from the table', () => {
      store.view.feedTableView = { events: true };
      render(
        <Provider store={mockStore(store)}>
          <MockSocketProvider>
            <MapContext.Provider value={map}>
              <RouterNavigateCapture />

              <SideBar />
            </MapContext.Provider>
          </MockSocketProvider>
        </Provider>,
        { initialEntries: ['/events/123'] }
      );

      navigateTo('/');

      expect(screen.getByTestId('sideBar-tab').parentElement).not.toHaveClass('tableView');
    });

    test('adds the thread of a reply that lands while the Otus tab slides out', () => {
      store.view.systemConfig.otusUrl = 'https://otus.example.com';
      const mockedStore = mockStore(store);
      renderOpenSideBar('/atlas', mockedStore);
      const otusFrameWindow = screen.getByTitle('Atlas chat').contentWindow;

      navigateTo('/');
      dispatchOtusReplyMessage(otusFrameWindow, 'thread-1');

      expect(screen.getByTestId('sideBar-tab')).toHaveAttribute('inert');
      expect(mockedStore.getActions()).toContainEqual(addOtusUnreadThread('thread-1'));
    });

    test('renders the new tab when the sidebar opens again while it slides out', () => {
      renderOpenSideBar();

      navigateTo('/');
      navigateTo('/layers');

      expect(screen.getByTestId('mapLayersTab')).toBeInTheDocument();
      expect(screen.queryByTestId('settingsPane')).toBeNull();
      expect(screen.getByTestId('sideBar-tab')).not.toHaveAttribute('inert');
    });
  });

  describe('main menu', () => {
    const getMenuButton = () => screen.getByRole('button', { name: 'Main menu' });

    const navigationMenuActions = (mockedStore) => mockedStore.getActions()
      .filter((action) => action.type === SET_IS_NAVIGATION_MENU_EXPANDED);

    const renderWithNavigationMenu = (isNavigationMenuExpanded = false) => {
      store.view.sideBar.isNavigationMenuExpanded = isNavigationMenuExpanded;
      const mockedStore = mockStore(store);
      renderSideBar(mockedStore);

      return mockedStore;
    };

    afterEach(() => {
      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = true;
    });

    test('holds the button that controls it on medium layouts and up', () => {
      renderWithNavigationMenu();

      expect(document.getElementById(getMenuButton().getAttribute('aria-controls'))).toContainElement(getMenuButton());
    });

    test('leaves its button to the top bar on small layouts', () => {
      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;
      renderWithNavigationMenu();

      expect(screen.queryByRole('button', { name: 'Main menu' })).toBeNull();
    });

    test('keeps the global menu out of reach while collapsed', () => {
      renderWithNavigationMenu();

      expect(screen.getByTestId('globalMenu')).toHaveAttribute('inert');
    });

    test('brings the global menu within reach while expanded', () => {
      renderWithNavigationMenu(true);

      expect(screen.getByTestId('globalMenu')).not.toHaveAttribute('inert');
    });

    test('collapses and returns focus to its button when the user presses escape inside it', async () => {
      const mockedStore = renderWithNavigationMenu(true);

      screen.getByRole('link', { name: 'Patrols' }).focus();
      await userEvent.keyboard('{Escape}');

      expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(false)]);
      expect(getMenuButton()).toHaveFocus();
    });

    test('leaves focus where it is when the user presses escape while it is collapsed', async () => {
      const mockedStore = renderWithNavigationMenu();

      screen.getByRole('link', { name: 'Patrols' }).focus();
      await userEvent.keyboard('{Escape}');

      expect(navigationMenuActions(mockedStore)).toEqual([]);
      expect(screen.getByRole('link', { name: 'Patrols' })).toHaveFocus();
    });

    test('scrolls back to its top when it collapses, where the rail shows the tab links', () => {
      const scrollTopSetter = jest.spyOn(Element.prototype, 'scrollTop', 'set');
      const { rerender } = renderSideBar(mockStore({
        ...store,
        view: { ...store.view, sideBar: { ...store.view.sideBar, isNavigationMenuExpanded: true } },
      }));

      expect(scrollTopSetter).not.toHaveBeenCalled();

      rerender(sideBarTree(mockStore(store)));

      expect(scrollTopSetter).toHaveBeenCalledWith(0);
    });

    test('titles the tab links with their labels while collapsed', () => {
      renderWithNavigationMenu();

      expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('title', 'Patrols');
      expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('title', 'Settings');
    });

    test('leaves the tab links untitled while expanded, since their labels show', () => {
      renderWithNavigationMenu(true);

      expect(screen.getByRole('link', { name: 'Patrols' })).not.toHaveAttribute('title');
    });

    test('stays expanded after a tab link is followed on medium layouts and up', async () => {
      const mockedStore = renderWithNavigationMenu(true);

      await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

      expect(navigationMenuActions(mockedStore)).toEqual([]);
    });

    describe('on small layouts', () => {
      let topBarMenuButton;
      beforeEach(() => {
        BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;

        topBarMenuButton = document.createElement('button');
        topBarMenuButton.id = NAVIGATION_MENU_BUTTON_ID;
        document.body.append(topBarMenuButton);
      });

      afterEach(() => {
        topBarMenuButton.remove();
      });

      const getCloseButton = () => screen.getByRole('button', { name: 'Close main menu' });

      test('heads the menu with the logo, since it covers the top bar', () => {
        renderWithNavigationMenu(true);

        expect(document.getElementById(NAVIGATION_MENU_ID))
          .toContainElement(screen.getByRole('img', { name: 'EarthRanger Logo' }));
      });

      test('moves focus to its close button when it expands', () => {
        renderWithNavigationMenu(true);

        expect(getCloseButton()).toHaveFocus();
      });

      test('collapses and returns focus to the top bar button when its close button is clicked', async () => {
        const mockedStore = renderWithNavigationMenu(true);

        await userEvent.click(getCloseButton());

        expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(false)]);
        expect(topBarMenuButton).toHaveFocus();
      });

      test('collapses when the user presses escape after clicking a blank spot inside it', async () => {
        const mockedStore = renderWithNavigationMenu(true);

        await userEvent.click(screen.getByRole('img', { name: 'EarthRanger Logo' }));
        await userEvent.keyboard('{Escape}');

        expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(false)]);
        expect(topBarMenuButton).toHaveFocus();
      });

      test('collapses and returns focus to the top bar button when a tab link is followed', async () => {
        const mockedStore = renderWithNavigationMenu(true);

        await userEvent.click(screen.getByRole('link', { name: 'Patrols' }));

        expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(false)]);
        expect(topBarMenuButton).toHaveFocus();
      });

      test('keeps the panel it covers out of reach while expanded', () => {
        renderWithNavigationMenu(true);

        expect(screen.getByTestId('sideBar-tab').parentElement).toHaveAttribute('inert');
      });

      test('leaves the panel within reach while collapsed', () => {
        renderWithNavigationMenu();

        expect(screen.getByTestId('sideBar-tab').parentElement).not.toHaveAttribute('inert');
      });

      test('shows Atlas, rather than closing it, when the user follows its active tab link', async () => {
        store.view.systemConfig.otusUrl = 'https://otus.example.com';
        useLocationMock = jest.fn((() => ({ pathname: '/atlas' })));
        useLocation.mockImplementation(useLocationMock);
        const mockedStore = renderWithNavigationMenu(true);

        await userEvent.click(screen.getByRole('link', { name: 'Atlas' }));

        expect(navigate).not.toHaveBeenCalledWith('/');
        expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(false)]);
      });

      test('moves focus to its button in the rail when the layout widens while it is expanded', () => {
        renderWithNavigationMenu(true);
        topBarMenuButton.remove();

        BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = true;
        act(() => window.dispatchEvent(new Event('resize')));

        expect(getMenuButton()).toHaveFocus();
      });
    });
  });

  describe('table view button', () => {
    const tableViewActions = (mockedStore) => mockedStore.getActions()
      .filter((action) => action.type === SET_FEED_TABLE_VIEW);

    const renderWithFeedTable = (feedTableView = {}) => {
      store.view.feedTableView = feedTableView;
      const mockedStore = mockStore(store);
      renderSideBar(mockedStore);

      return mockedStore;
    };

    test('shows the events feed as a table', async () => {
      const mockedStore = renderWithFeedTable();

      await userEvent.click(screen.getByRole('button', { name: 'Show as table' }));

      expect(tableViewActions(mockedStore)).toEqual([setFeedTableView('events', true)]);
    });

    test('marks the button as active only while the table is shown', () => {
      renderWithFeedTable({ events: true });

      expect(screen.getByRole('button', { name: 'Show as list' })).toHaveClass('active');
    });

    test('leaves the button inactive in the list', () => {
      renderWithFeedTable();

      expect(screen.getByRole('button', { name: 'Show as table' })).not.toHaveClass('active');
    });

    test('shows the table as a list again', async () => {
      const mockedStore = renderWithFeedTable({ events: true });

      await userEvent.click(screen.getByRole('button', { name: 'Show as list' }));

      expect(tableViewActions(mockedStore)).toEqual([setFeedTableView('events', false)]);
    });

    test('opens the table from a shared table link', () => {
      useLocation.mockImplementation(jest.fn(() => ({ pathname: '/events', search: '?view=table' })));

      const mockedStore = renderWithFeedTable();

      expect(tableViewActions(mockedStore)).toEqual([setFeedTableView('events', true)]);
    });

    test('is not shown with the table feature flag turned off', () => {
      store.view.experimentalFeatures = { FEED_TABLE: false };
      renderSideBar();

      expect(screen.queryByRole('button', { name: 'Show as table' })).toBeNull();
    });

    test('is not shown below the medium layout', () => {
      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = false;

      renderWithFeedTable();

      expect(screen.queryByRole('button', { name: 'Show as table' })).toBeNull();

      BREAKPOINTS.screenIsMediumLayoutOrLarger.matches = true;
    });

    test('is not shown on a detail view', () => {
      useLocation.mockImplementation(jest.fn(() => ({ pathname: '/events/123' })));

      renderWithFeedTable();

      expect(screen.queryByRole('button', { name: 'Show as table' })).toBeNull();
    });

    test('is not shown on tabs without a feed', () => {
      useLocation.mockImplementation(jest.fn(() => ({ pathname: '/layers' })));

      renderWithFeedTable();

      expect(screen.queryByRole('button', { name: 'Show as table' })).toBeNull();
    });
  });

  describe('when Atlas opens a record from its frame', () => {
    let atlasTools;
    beforeEach(() => {
      mockRecordTitleDelayMs = 300;
      map = createAnimatedMapMock();
      store.view.systemConfig.otusUrl = 'https://otus.example.com';
      store.view.timeSliderState = { active: false, virtualDate: null };
      useLocationMock = jest.fn((() => ({ key: 'default', pathname: '/atlas' })));
      useLocation.mockImplementation(useLocationMock);
      window.history.replaceState(null, '', '/atlas');
    });

    afterEach(() => {
      mockRecordTitleDelayMs = null;
      window.history.replaceState(null, '', '/');
    });

    const AtlasToolsReader = () => {
      atlasTools = useContext(AtlasToolsContext);

      return null;
    };

    const renderSideBarWithAtlasTools = () => {
      const mockedStore = mockStore(store);
      const tree = () => <Provider store={mockedStore}>
        <MockSocketProvider>
          <MapContext.Provider value={map}>
            <AtlasToolsProvider>
              <SideBar />

              <AtlasToolsReader />
            </AtlasToolsProvider>
          </MapContext.Provider>
        </MockSocketProvider>
      </Provider>;
      const { rerender } = render(tree());

      navigate.mockImplementation((path, options) => {
        window.history[options?.replace ? 'replaceState' : 'pushState']({ key: path, usr: null }, '', path);
        useLocation.mockImplementation(() => ({ key: path, pathname: path }));
        act(() => rerender(tree()));
      });
    };

    test('moves focus from the frame to the panel at once, then to the record title once it loads', async () => {
      renderSideBarWithAtlasTools();
      screen.getByTitle('Atlas chat').focus();

      const calling = atlasTools.callTool('open-event', { id: eventWithPoint.id });

      await waitFor(() => expect(screen.getByTestId('sideBar-tab')).toHaveFocus());
      expect(screen.queryByRole('heading', { name: 'Record title' })).toBeNull();

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Record title' })).toHaveFocus());
      let result;
      await act(async () => {
        result = await calling;
      });

      expect(result.content[0].text).toMatch(new RegExp(`^Opened event ${eventWithPoint.id}`));
    });
  });
});
