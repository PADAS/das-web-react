import { createMapMock } from '../../../__test-helpers/mocks';
import { FIT_MAX_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import { SIDEBAR_PANEL_HEADING_ID, SIDEBAR_WIDTH_PIXELS, VERTICAL_NAV_RAIL_WIDTH_PIXELS } from '../../../constants';
import StepAbortedError from '../StepAbortedError';

import createToolContext, { NAVIGATION_OUTCOMES } from './';

describe('AtlasTools - utils - createToolContext', () => {
  let cameraHistory, controller, environment, store, warn;
  beforeEach(() => {
    cameraHistory = { begin: jest.fn(() => 'the session'), move: jest.fn(async () => {}) };
    controller = new AbortController();
    environment = {
      isMediumLayoutOrLarger: true,
      isNavigationBlocked: false,
      jumpToLocation: jest.fn(),
      location: { pathname: '/atlas', state: null },
      map: createMapMock(),
      navigate: jest.fn((path) => {
        environment.location = { pathname: path, state: null };
      }),
    };
    store = mockStore({ data: {}, view: { systemConfig: { events: true }, userPreferences: {} } });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
    document.body.innerHTML = '';
  });

  const createContext = () => createToolContext({
    batch: 'reply-1',
    cameraHistory,
    getEnvironment: () => environment,
    name: 'open-event',
    signal: controller.signal,
    store,
  });

  test('dispatches to the store until the call is given up on', () => {
    const context = createContext();

    context.dispatch({ type: 'FIRST' });
    controller.abort();

    expect(() => context.dispatch({ type: 'SECOND' })).toThrow(StepAbortedError);
    expect(() => context.guardedStore.dispatch({ type: 'THIRD' })).toThrow(StepAbortedError);
    expect(store.getActions()).toEqual([{ type: 'FIRST' }]);
  });

  test('refuses with a sentence saying nothing changed', () => {
    const result = createContext().refuse('events are turned off on this site');

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(result.content[0].text).toBe('Nothing changed: events are turned off on this site.');
  });

  test('reads flags from the site configuration', () => {
    const context = createContext();

    expect(context.isFlagOn('events')).toBe(true);
    expect(context.isFlagOn('patrol_management')).toBe(false);
  });

  test('begins camera moves in its batch', () => {
    expect(createContext().beginCameraMove()).toBe('the session');
    expect(cameraHistory.begin).toHaveBeenCalledWith('reply-1');
  });

  test('fits a bbox with an area without zooming past the fit limit', () => {
    createContext().fitBounds([36.1, -1.5, 36.9, -1.1]);

    expect(environment.jumpToLocation)
      .toHaveBeenCalledWith([[36.1, -1.5], [36.9, -1.1]], undefined, { maxZoom: FIT_MAX_ZOOM });
  });

  test('flies to a bbox without an area', () => {
    createContext().fitBounds([36.1, -1.5, 36.1, -1.5]);

    expect(environment.jumpToLocation).toHaveBeenCalledWith([36.1, -1.5], undefined, { isFlight: true });
  });

  test('frames a subject a third of the way down the map, clear of the panel', () => {
    environment.location.pathname = '/events';
    environment.map.getContainer = () => ({ getBoundingClientRect: () => ({ height: 900, width: 1440 }) });

    createContext().frameSubject([36.8, -1.3]);

    expect(environment.map.flyTo).toHaveBeenCalledWith(expect.objectContaining({
      center: [36.8, -1.3],
      padding: { bottom: 0, left: SIDEBAR_WIDTH_PIXELS + VERTICAL_NAV_RAIL_WIDTH_PIXELS, right: 90, top: 300 },
      zoom: 14,
    }));
  });

  describe('navigateTo', () => {
    test('opens the path and reports it opened', async () => {
      const outcome = await createContext().navigateTo('/events', { navigationData: { from: 'atlas' } });

      expect(outcome).toBe(NAVIGATION_OUTCOMES.OPENED);
      expect(environment.navigate).toHaveBeenCalledWith('/events', undefined, { from: 'atlas' });
    });

    test('replaces a path already open, keeping its history state', async () => {
      environment.location = { pathname: '/events', state: { atlasCamera: { center: [1, 2], zoom: 3 } } };

      await createContext().navigateTo('/events');

      expect(environment.navigate).toHaveBeenCalledWith(
        '/events',
        { replace: true, state: { atlasCamera: { center: [1, 2], zoom: 3 } } },
        undefined
      );
    });

    test('does not leave a record with unsaved edits unless asked to prompt', async () => {
      environment.isNavigationBlocked = true;

      const outcome = await createContext().navigateTo('/events');

      expect(outcome).toBe(NAVIGATION_OUTCOMES.BLOCKED);
      expect(environment.navigate).not.toHaveBeenCalled();
    });

    test('lets the app ask the user about unsaved edits when asked to prompt', async () => {
      environment.isNavigationBlocked = true;

      const outcome = await createContext().navigateTo('/events/1', { shouldPromptIfBlocked: true });

      expect(outcome).toBe(NAVIGATION_OUTCOMES.PROMPTED);
      expect(environment.navigate).toHaveBeenCalledWith('/events/1', undefined, undefined);
    });

    test('reports a redirection when the route does not open', async () => {
      environment.navigate = jest.fn();

      const outcome = await createContext().navigateTo('/patrols');

      expect(outcome).toBe(NAVIGATION_OUTCOMES.REDIRECTED);
    });

    test('moves focus from the Otus frame to the heading of the panel that opened', async () => {
      const frame = document.createElement('iframe');
      document.body.appendChild(frame);
      frame.focus();
      environment.navigate = jest.fn((path) => {
        environment.location = { pathname: path, state: null };
        const heading = document.createElement('h3');
        heading.id = SIDEBAR_PANEL_HEADING_ID;
        heading.tabIndex = -1;
        document.body.appendChild(heading);
      });

      await createContext().navigateTo('/events');

      expect(document.getElementById(SIDEBAR_PANEL_HEADING_ID)).toHaveFocus();
    });

    test('leaves focus alone when it was not in the Otus frame', async () => {
      const button = document.createElement('button');
      document.body.appendChild(button);
      button.focus();
      environment.navigate = jest.fn((path) => {
        environment.location = { pathname: path, state: null };
        const heading = document.createElement('h3');
        heading.id = SIDEBAR_PANEL_HEADING_ID;
        heading.tabIndex = -1;
        document.body.appendChild(heading);
      });

      await createContext().navigateTo('/events');

      expect(button).toHaveFocus();
    });

    test('does not navigate once the call is given up on', async () => {
      controller.abort();

      await expect(createContext().navigateTo('/events')).rejects.toThrow(StepAbortedError);
      expect(environment.navigate).not.toHaveBeenCalled();
    });
  });
});
