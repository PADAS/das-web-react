import CallAbortedError from '../CallAbortedError';
import { createAnimatedMapMock } from '../../../__test-helpers/mocks';
import {
  createAtlasToolsState,
  createToolContextMock,
  readMapView,
} from '../../../__test-helpers/atlasTools';
import {
  EXPANDED_VERTICAL_NAV_WIDTH_PIXELS,
  SIDEBAR_PANEL_ID,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../../../constants';
import { NAVIGATION_OUTCOMES, ROUTE_CHANGE_TIMEOUT_MS, STATUS_META_KEY, TOOL_STATUSES } from '../constants';
import { setTrackSettingsForSession } from '../../../ducks/tracks';
import { updateGlobalDateRangeForSession } from '../../../ducks/global-date-range';

import createToolContext from './';

const USER_DATE_RANGE = { lower: '2026-11-01T00:00:00.000Z', upper: null };

describe('AtlasTools - utils - createToolContext', () => {
  let controller, state, warn;
  beforeEach(() => {
    controller = new AbortController();
    state = createAtlasToolsState();
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
    document.body.innerHTML = '';
  });

  const createMock = (environment) => createToolContextMock(state, { environment, signal: controller.signal });

  test('dispatches to the store until the call is given up on', () => {
    const toolContextMock = createMock();

    toolContextMock.context.dispatch({ type: 'FIRST' });
    controller.abort();

    expect(() => toolContextMock.context.dispatch({ type: 'SECOND' })).toThrow(CallAbortedError);
    expect(() => toolContextMock.context.guardedStore.dispatch({ type: 'THIRD' })).toThrow(CallAbortedError);
    expect(toolContextMock.store.getActions()).toEqual([{ type: 'FIRST' }]);
  });

  test('refuses with a sentence saying nothing changed', () => {
    const result = createMock().context.refuse('events are turned off on this site');

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(result.content[0].text).toBe('Nothing changed: events are turned off on this site.');
  });

  test('reads flags from the site configuration', () => {
    state.view.systemConfig.patrol_enabled = false;
    const context = createMock().context;

    expect(context.isFlagOn('events_enabled')).toBe(true);
    expect(context.isFlagOn('patrol_enabled')).toBe(false);
  });

  describe('closeTimeSlider', () => {
    test('says nothing when the slider is closed', () => {
      expect(createMock().context.closeTimeSlider()).toBe('');
    });

    test('closes the slider and says so', () => {
      state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
      const toolContextMock = createMock();

      expect(toolContextMock.context.closeTimeSlider()).toBe(' Closed the time slider first.');
      expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(false);
    });

    test('says it put back the user\'s own settings when Atlas had set them for the session', () => {
      state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
      const toolContextMock = createMock();
      toolContextMock.store.dispatch(
        updateGlobalDateRangeForSession({ lower: '2026-11-09T00:00:00.000Z', upper: null })
      );
      toolContextMock.store.dispatch(setTrackSettingsForSession({ length: 3 }));

      const text = toolContextMock.context.closeTimeSlider();

      expect(text).toBe(' Closed the time slider first, which put back the user\'s own date range and track length.');
      expect(toolContextMock.store.getState().data.eventFilter.filter.date_range).toEqual(USER_DATE_RANGE);
      expect(toolContextMock.store.getState().view.trackSettings.length).toBe(21);
    });
  });

  describe('getTimeSliderDate', () => {
    test('is null while the slider is closed', () => {
      expect(createMock().context.getTimeSliderDate()).toBeNull();
    });

    test('is the date the user moved the slider to', () => {
      state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };

      expect(createMock().context.getTimeSliderDate()).toBe('2026-11-10T00:00:00.000Z');
    });

    test('is the end of the date range before the user moves the slider', () => {
      state.view.timeSliderState = { active: true, virtualDate: null };
      state.data.eventFilter.filter.date_range = {
        lower: '2026-11-01T00:00:00.000Z',
        upper: '2026-11-15T00:00:00.000Z',
      };

      expect(createMock().context.getTimeSliderDate()).toBe('2026-11-15T00:00:00.000Z');
    });
  });

  describe('camera moves', () => {
    test('fits a bbox with an area', async () => {
      const toolContextMock = createMock();

      await toolContextMock.context.moveCamera(() => toolContextMock.context.fitBounds([36, -2, 37, -1]));
      const view = readMapView(toolContextMock.environment.map);

      expect(view.center[0]).toBeCloseTo(36.5);
      expect(view.center[1]).toBeCloseTo(-1.5);
    });

    test('flies to a bbox without an area', async () => {
      const toolContextMock = createMock();

      await toolContextMock.context.moveCamera(() => toolContextMock.context.fitBounds([36.1, -1.5, 36.1, -1.5]));

      expect(readMapView(toolContextMock.environment.map)).toEqual({ center: [36.1, -1.5], zoom: 15 });
    });

    test('leaves one history entry for the moves of one call, with the camera from before it', async () => {
      const toolContextMock = createMock();
      const viewBefore = readMapView(toolContextMock.environment.map);

      await toolContextMock.context.moveCamera(() => toolContextMock.context.flyTo([36, -1], 12));
      await toolContextMock.context.moveCamera(() => toolContextMock.context.flyTo([37, -2], 13));
      const history = toolContextMock.environment.history;

      expect(history.entries).toHaveLength(2);
      expect(history.entries[0].state.atlasCamera).toEqual({ ...viewBefore, bearing: 0, pitch: 0 });
      expect(history.entries[1].state.atlasCamera.zoom).toBe(13);
    });

    test('leaves an entry the user navigates to during a move that follows another at once as it was', async () => {
      const toolContextMock = createMock();
      const context = toolContextMock.context;
      const environment = toolContextMock.environment;

      await context.moveCamera(() => context.flyTo([36, -1], 12));
      await context.moveCamera(() => {
        context.flyTo([37, -2], 13);
        environment.routerNavigate('/layers');
      });

      expect(environment.history.entries.map((entry) => entry.pathname)).toEqual(['/', '/', '/layers']);
      expect(environment.history.entries[1].state.atlasCamera.zoom).toBe(12);
      expect(environment.history.entries[2].state).toBeNull();
    });

    test('frames a subject a third of the way up the map, leaving the map\'s padding as it was', async () => {
      const toolContextMock = createMock({ location: { hash: '', pathname: '/events', search: '', state: null } });
      const map = toolContextMock.environment.map;
      const paddingBefore = map.getPadding();

      await toolContextMock.context.moveCamera(() => toolContextMock.context.frameSubject([36.8, -1.3]));

      expect(map.project([36.8, -1.3]).y).toBeCloseTo(400);
      expect(map.getZoom()).toBe(14);
      expect(map.getPadding()).toEqual(paddingBefore);
    });

    test('frames a subject in the middle of the room above a bottom inset its padding is given', async () => {
      const toolContextMock = createMock({ location: { hash: '', pathname: '/events', search: '', state: null } });
      const context = toolContextMock.context;
      const map = toolContextMock.environment.map;

      await context.moveCamera(() => context.frameSubject([36.8, -1.3], 14, { padding: context.calcFramingPadding(84) }));

      expect(map.project([36.8, -1.3]).y).toBeCloseTo(358);
    });

    test('gives a bottom inset at most a third of the map, half the room below the framing\'s top', () => {
      const toolContextMock = createMock({ location: { hash: '', pathname: '/events', search: '', state: null } });

      expect(toolContextMock.context.calcFramingPadding(500)).toMatchObject({ bottom: 200, top: 200 });
    });

    test('leaves room on the left for the rail while no tab is open', () => {
      expect(createMock().context.calcFramingPadding().left).toBe(VERTICAL_NAV_RAIL_WIDTH_PIXELS);
    });

    test('leaves room on the left for the expanded main menu while no tab is open', () => {
      state.view.sideBar = { isNavigationMenuExpanded: true, showSideBar: true };

      expect(createMock().context.calcFramingPadding().left).toBe(EXPANDED_VERTICAL_NAV_WIDTH_PIXELS);
    });

    test('frames a subject at the map\'s own tilt and bearing', async () => {
      const toolContextMock = createMock({ map: createAnimatedMapMock({ bearing: 30, pitch: 45 }) });
      const map = toolContextMock.environment.map;

      await toolContextMock.context.moveCamera(() => toolContextMock.context.frameSubject([36.8, -1.3]));

      expect(map.getBearing()).toBe(30);
      expect(map.getPitch()).toBe(45);
    });

    test('stops moving the map once the call is given up on', async () => {
      const toolContextMock = createMock();
      controller.abort();

      await expect(toolContextMock.context.moveCamera(() => toolContextMock.context.flyTo([36, -1])))
        .rejects.toThrow(CallAbortedError);
      expect(readMapView(toolContextMock.environment.map)).toEqual({ center: [0, 0], zoom: 10 });
    });
  });

  describe('navigateTo', () => {
    test('opens the path with its navigation data and reports it opened', async () => {
      const toolContextMock = createMock();

      const outcome = await toolContextMock.context.navigateTo(
        '/layers',
        { navigationData: { mapLayersTab: 'features' } }
      );

      expect(outcome).toBe(NAVIGATION_OUTCOMES.OPENED);
      expect(toolContextMock.environment.location.pathname).toBe('/layers');
      expect(toolContextMock.environment.navigationData).toEqual({ mapLayersTab: 'features' });
    });

    test('leaves the camera from before it on the entry it leaves, and moves after it on the new one', async () => {
      const toolContextMock = createMock();
      const viewBefore = readMapView(toolContextMock.environment.map);

      await toolContextMock.context.navigateTo('/events/1');
      await toolContextMock.context.moveCamera(() => toolContextMock.context.flyTo([36, -1], 12));
      const history = toolContextMock.environment.history;

      expect(history.entries.map((entry) => entry.pathname)).toEqual(['/', '/events/1']);
      expect(history.entries[0].state.atlasCamera).toEqual({ ...viewBefore, bearing: 0, pitch: 0 });
      expect(history.entries[1].state.atlasCamera.zoom).toBe(12);
    });

    test('opens a path the app still shows after the user went Back from it', async () => {
      const eventLocation = { hash: '', key: 'event', pathname: '/events/1', search: '', state: null };
      const feedLocation = { hash: '', key: 'feed', pathname: '/events', search: '', state: null };
      const toolContextMock = createMock({ location: feedLocation });
      const environment = toolContextMock.environment;
      environment.history = { entries: [feedLocation, eventLocation], index: 1 };
      environment.location = eventLocation;
      environment.goBack();
      const startTime = Date.now();

      const outcome = await toolContextMock.context.navigateTo('/events/1');

      expect(outcome).toBe(NAVIGATION_OUTCOMES.OPENED);
      expect(environment.navigate).toHaveBeenCalledWith('/events/1', undefined, undefined);
      expect(environment.history.entries.map((entry) => entry.pathname)).toEqual(['/events', '/events/1']);
      expect(environment.history.index).toBe(1);
      expect(Date.now() - startTime).toBeLessThan(ROUTE_CHANGE_TIMEOUT_MS / 2);
    });

    test('opens a path when the user\'s Back renders just before Atlas\'s navigation', async () => {
      const eventLocation = { hash: '', key: 'event', pathname: '/events/1', search: '', state: null };
      const feedLocation = { hash: '', key: 'feed', pathname: '/events', search: '', state: null };
      const toolContextMock = createMock({ location: feedLocation });
      const environment = toolContextMock.environment;
      environment.history = { entries: [feedLocation, eventLocation], index: 1 };
      environment.location = eventLocation;
      const navigate = environment.navigate.getMockImplementation();
      environment.navigate.mockImplementation((...navigateArguments) => {
        environment.location = feedLocation;
        navigate(...navigateArguments);
      });
      environment.goBack();

      const outcome = await toolContextMock.context.navigateTo('/patrols');

      expect(outcome).toBe(NAVIGATION_OUTCOMES.OPENED);
      expect(environment.location.pathname).toBe('/patrols');
    });

    test('does not navigate to a path already open, but hands it the navigation data', async () => {
      const toolContextMock = createMock({ location: { hash: '', pathname: '/layers', search: '', state: null } });

      const outcome = await toolContextMock.context.navigateTo(
        '/layers',
        { navigationData: { mapLayersTab: 'subjects' } }
      );

      expect(outcome).toBe(NAVIGATION_OUTCOMES.OPENED);
      expect(toolContextMock.environment.history.entries).toHaveLength(1);
      expect(toolContextMock.environment.navigationData).toEqual({ mapLayersTab: 'subjects' });
    });

    test('does not leave a record with unsaved edits unless asked to prompt', async () => {
      const toolContextMock = createMock({ isNavigationBlocked: true });

      const outcome = await toolContextMock.context.navigateTo('/events');

      expect(outcome).toBe(NAVIGATION_OUTCOMES.BLOCKED);
      expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
    });

    test('lets the app ask the user about unsaved edits when asked to prompt, writing no camera', async () => {
      const toolContextMock = createMock({ isNavigationBlocked: true });

      const outcome = await toolContextMock.context.navigateTo('/events/1', { shouldPromptIfBlocked: true });

      expect(outcome).toBe(NAVIGATION_OUTCOMES.PROMPTED);
      expect(toolContextMock.environment.navigate).toHaveBeenCalledWith('/events/1', undefined, undefined);
      expect(toolContextMock.environment.history.entries[0].state).toBeNull();
    });

    test('reports a redirection when the route does not open', async () => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
      const toolContextMock = createMock();
      toolContextMock.environment.navigate = jest.fn();

      const outcome = toolContextMock.context.navigateTo('/patrols');
      await jest.advanceTimersByTimeAsync(ROUTE_CHANGE_TIMEOUT_MS);
      jest.useRealTimers();

      expect(await outcome).toBe(NAVIGATION_OUTCOMES.REDIRECTED);
    });

    test('reports a redirection to another route at once', async () => {
      const toolContextMock = createMock();
      toolContextMock.environment.navigate = jest.fn(() => toolContextMock.environment.routerNavigate('/layers'));
      const startTime = Date.now();

      const outcome = await toolContextMock.context.navigateTo('/patrols');

      expect(outcome).toBe(NAVIGATION_OUTCOMES.REDIRECTED);
      expect(Date.now() - startTime).toBeLessThan(ROUTE_CHANGE_TIMEOUT_MS / 2);
    });

    test('does not navigate once the call is given up on', async () => {
      const toolContextMock = createMock();
      controller.abort();

      await expect(toolContextMock.context.navigateTo('/events')).rejects.toThrow(CallAbortedError);
      expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
    });

    describe('focus', () => {
      let frame, panel;
      beforeEach(() => {
        panel = document.createElement('div');
        panel.id = SIDEBAR_PANEL_ID;
        panel.tabIndex = -1;
        frame = document.createElement('iframe');
        panel.appendChild(frame);
        document.body.appendChild(panel);
      });

      const renderTitle = () => {
        const title = document.createElement('h3');
        title.setAttribute('data-sidebar-panel-title', '');
        title.tabIndex = -1;
        panel.appendChild(title);

        return title;
      };

      const waitFor = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

      test('moves focus from the Otus frame to the panel at once, then to its title once it renders', async () => {
        const toolContextMock = createMock({ location: { hash: '', pathname: '/atlas', search: '', state: null } });
        frame.focus();

        await toolContextMock.context.navigateTo('/events/1');

        expect(panel).toHaveFocus();
        expect(panel).toHaveAttribute('data-focused-by-atlas');

        const title = renderTitle();
        await waitFor(100);

        expect(title).toHaveFocus();
        expect(title).toHaveAttribute('data-focused-by-atlas');
        expect(panel).not.toHaveAttribute('data-focused-by-atlas');
      });

      test('ignores a title outside the panel', async () => {
        const toolContextMock = createMock({ location: { hash: '', pathname: '/atlas', search: '', state: null } });
        const otherTitle = document.createElement('h2');
        otherTitle.setAttribute('data-sidebar-panel-title', '');
        otherTitle.tabIndex = -1;
        document.body.appendChild(otherTitle);
        frame.focus();

        await toolContextMock.context.navigateTo('/events/1');
        await waitFor(100);

        expect(panel).toHaveFocus();
      });

      test('moves focus on from a title it focused when the reply navigates again', async () => {
        const toolContextMock = createMock({ location: { hash: '', pathname: '/atlas', search: '', state: null } });
        frame.focus();
        const feedTitle = renderTitle();
        await toolContextMock.context.navigateTo('/events');
        await waitFor(100);

        expect(feedTitle).toHaveFocus();

        await toolContextMock.context.navigateTo('/events/1');

        expect(panel).toHaveFocus();

        feedTitle.remove();
        const recordTitle = renderTitle();
        await waitFor(100);

        expect(recordTitle).toHaveFocus();
      });

      test('moves focus back to a title it focused that the next tab renames', async () => {
        const toolContextMock = createMock({ location: { hash: '', pathname: '/atlas', search: '', state: null } });
        frame.focus();
        const tabTitle = renderTitle();
        tabTitle.textContent = 'Events';
        await toolContextMock.context.navigateTo('/events');
        await waitFor(100);

        await toolContextMock.context.navigateTo('/patrols');
        tabTitle.textContent = 'Patrols';
        await waitFor(100);

        expect(tabTitle).toHaveFocus();
      });

      test('leaves focus alone when it was not in the Otus frame', async () => {
        const toolContextMock = createMock({ location: { hash: '', pathname: '/atlas', search: '', state: null } });
        const button = document.createElement('button');
        document.body.appendChild(button);
        button.focus();

        await toolContextMock.context.navigateTo('/events/1');
        renderTitle();
        await waitFor(100);

        expect(button).toHaveFocus();
      });

      test('leaves focus where the user moved it before the title rendered', async () => {
        const toolContextMock = createMock({ location: { hash: '', pathname: '/atlas', search: '', state: null } });
        const button = document.createElement('button');
        panel.appendChild(button);
        frame.focus();

        await toolContextMock.context.navigateTo('/events/1');
        button.focus();
        renderTitle();
        await waitFor(100);

        expect(button).toHaveFocus();
      });
    });
  });

  test('shares one history entry with the other calls of its batch', async () => {
    const toolContextMock = createMock();
    const otherContext = createToolContext({
      batch: 'reply-1',
      cameraHistory: toolContextMock.environment.cameraHistory,
      getEnvironment: () => toolContextMock.environment,
      name: 'another-tool',
      signal: controller.signal,
      store: toolContextMock.store,
    });

    await toolContextMock.context.moveCamera(() => toolContextMock.context.flyTo([36, -1], 12));
    await otherContext.moveCamera(() => otherContext.flyTo([37, -2], 13));

    expect(toolContextMock.environment.history.entries).toHaveLength(2);
  });
});
