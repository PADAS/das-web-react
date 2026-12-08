import { useContext } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router';
import pick from 'lodash/pick';
import { Provider } from 'react-redux';
import { render as renderWithoutRouter } from '@testing-library/react';

import { act, render, waitFor } from '../test-utils';
import CallAbortedError from './utils/CallAbortedError';
import { createMapMock } from '../__test-helpers/mocks';
import HANDLERS_BY_TOOL_NAME from './handlers';
import { mockStore } from '../__test-helpers/MockStore';
import { STATUS_META_KEY, TOOL_CALL_TIMEOUT_MS, TOOL_STATUSES } from './utils/constants';
import toolResult from './utils/toolResult';
import UnknownToolError from './utils/UnknownToolError';
import { usePatrolsPermissions } from '../hooks/usePermissions';
import useWebMcpTools from './utils/useWebMcpTools';

import AtlasToolsProvider, { AtlasToolsContext, readBrowserHistoryEntry } from './';
import { MapContext } from '../MapContext';

jest.mock('./handlers', () => ({
  'fit-bounds': { handler: jest.fn(), needsMap: true },
  'jump-to': { handler: jest.fn(), needsMap: true },
  'set-events-heatmap': { handler: jest.fn(), needsMap: false },
  'show-subject': { handler: jest.fn(), needsMap: true },
}));

jest.mock('../hooks/usePermissions', () => ({
  ...jest.requireActual('../hooks/usePermissions'),
  usePatrolsPermissions: jest.fn(),
}));

jest.mock('./utils/useWebMcpTools', () => jest.fn());

const SUBJECT_ID = '6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f';
const JUMP_TO_ARGUMENTS = { coordinates: [36.8, -1.3] };

const createDeferred = () => {
  const deferred = {};
  deferred.promise = new Promise((resolve) => {
    deferred.resolve = resolve;
  });

  return deferred;
};

const readStatus = (result) => result._meta[STATUS_META_KEY];

describe('AtlasTools', () => {
  let atlasTools, map, store, warn;
  beforeEach(() => {
    map = createMapMock();
    store = mockStore({ data: {}, view: { systemConfig: {}, userPreferences: {} } });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    usePatrolsPermissions.mockImplementation(() => ({ hasPatrolsReadPermission: true }));
    Object.values(HANDLERS_BY_TOOL_NAME)
      .forEach((tool) => tool.handler.mockImplementation(async () => toolResult('Done.')));
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const AtlasToolsReader = () => {
    atlasTools = useContext(AtlasToolsContext);

    return null;
  };

  const renderAtlasToolsProvider = () => render(<Provider store={store}>
    <MapContext.Provider value={map}>
      <AtlasToolsProvider>
        <AtlasToolsReader />
      </AtlasToolsProvider>
    </MapContext.Provider>
  </Provider>);

  test('runs a call with its validated arguments and resolves to its result', async () => {
    renderAtlasToolsProvider();

    const result = await atlasTools.callTool('show-subject', { id: SUBJECT_ID.toUpperCase() });

    expect(HANDLERS_BY_TOOL_NAME['show-subject'].handler).toHaveBeenCalledWith({ id: SUBJECT_ID }, expect.anything());
    expect(result).toEqual(toolResult('Done.'));
  });

  test('resolves an invalid call to an invalid result without running it', async () => {
    renderAtlasToolsProvider();

    const result = await atlasTools.callTool('jump-to', { coordinates: [200, 0] });

    expect(HANDLERS_BY_TOOL_NAME['jump-to'].handler).not.toHaveBeenCalled();
    expect(result).toEqual(toolResult(
      'Invalid arguments for jump-to: coordinates[0] must be <= 180.',
      TOOL_STATUSES.INVALID
    ));
  });

  test('refuses a tool that needs the map while there is none, before the tool changes anything', async () => {
    map = null;
    HANDLERS_BY_TOOL_NAME['show-subject'].handler.mockImplementation(async (params, context) => {
      context.dispatch({ type: 'SHOWN' });
      context.getEnvironment().map.flyTo({ center: [36.8, -1.3] });

      return toolResult('Done.');
    });
    renderAtlasToolsProvider();

    const result = await atlasTools.callTool('show-subject', { id: SUBJECT_ID });

    expect(result).toEqual(toolResult(
      'Nothing changed: the map is not available, as it has not loaded yet or this browser cannot draw it.',
      TOOL_STATUSES.REFUSED
    ));
    expect(HANDLERS_BY_TOOL_NAME['show-subject'].handler).not.toHaveBeenCalled();
    expect(store.getActions()).toEqual([]);
  });

  test('runs a tool that does not need the map while there is none', async () => {
    map = null;
    renderAtlasToolsProvider();

    const result = await atlasTools.callTool('set-events-heatmap', { on: true });

    expect(HANDLERS_BY_TOOL_NAME['set-events-heatmap'].handler).toHaveBeenCalled();
    expect(result).toEqual(toolResult('Done.'));
  });

  test('rejects a call to a tool that does not exist', async () => {
    renderAtlasToolsProvider();

    await expect(atlasTools.callTool('open-record', {})).rejects.toBeInstanceOf(UnknownToolError);
  });

  test('offers the same dispatcher to WebMCP', () => {
    renderAtlasToolsProvider();

    expect(useWebMcpTools).toHaveBeenLastCalledWith(atlasTools.callTool);
  });

  test('runs calls one at a time, in the order they arrive', async () => {
    const firstCall = createDeferred();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => firstCall.promise);
    renderAtlasToolsProvider();

    const firstResult = atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    const secondResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] });
    await act(async () => {});

    expect(HANDLERS_BY_TOOL_NAME['fit-bounds'].handler).not.toHaveBeenCalled();

    firstCall.resolve(toolResult('Moved.'));

    await expect(firstResult).resolves.toEqual(toolResult('Moved.'));
    await expect(secondResult).resolves.toEqual(toolResult('Done.'));
  });

  test('reports a call as queued when it arrives, and as started when it leaves the queue', async () => {
    const firstCall = createDeferred();
    const onProgress = jest.fn();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => firstCall.promise);
    renderAtlasToolsProvider();

    atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    const secondResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] }, { onProgress });
    await act(async () => {});

    expect(onProgress.mock.calls).toEqual([[0, 'queued']]);

    firstCall.resolve(toolResult('Moved.'));
    await secondResult;

    expect(onProgress.mock.calls).toEqual([[0, 'queued'], [1, 'started']]);
  });

  test('runs a batched call ahead of the unbatched calls waiting', async () => {
    const firstCall = createDeferred();
    const handledToolNames = [];
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => {
      handledToolNames.push('jump-to');

      return firstCall.promise;
    });
    HANDLERS_BY_TOOL_NAME['fit-bounds'].handler.mockImplementation(async () => {
      handledToolNames.push('fit-bounds');

      return toolResult('Fitted.');
    });
    HANDLERS_BY_TOOL_NAME['set-events-heatmap'].handler.mockImplementation(async () => {
      handledToolNames.push('set-events-heatmap');

      return toolResult('Turned on.');
    });
    renderAtlasToolsProvider();

    atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    const unbatchedResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] });
    const batchedResult = atlasTools.callTool('set-events-heatmap', { on: true }, { batch: 'reply-1' });
    await act(async () => {});
    firstCall.resolve(toolResult('Moved.'));
    await Promise.all([unbatchedResult, batchedResult]);

    expect(handledToolNames).toEqual(['jump-to', 'set-events-heatmap', 'fit-bounds']);
  });

  test('drops the running and waiting calls of an older batch when a newer batch arrives', async () => {
    let runningContext;
    const runningCall = createDeferred();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation((params, context) => {
      runningContext = context;

      return runningCall.promise;
    });
    renderAtlasToolsProvider();

    const runningResult = atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS, { batch: 'reply-1' });
    const waitingResult = atlasTools.callTool('show-subject', { id: SUBJECT_ID }, { batch: 'reply-1' });
    await act(async () => {});
    const newerResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] }, { batch: 'reply-2' });

    expect(readStatus(await runningResult)).toBe(TOOL_STATUSES.SUPERSEDED);
    expect(readStatus(await waitingResult)).toBe(TOOL_STATUSES.SUPERSEDED);
    expect(readStatus(await newerResult)).toBe(TOOL_STATUSES.APPLIED);
    expect(HANDLERS_BY_TOOL_NAME['show-subject'].handler).not.toHaveBeenCalled();
    expect(() => runningContext.dispatch({ type: 'ANYTHING' })).toThrow(CallAbortedError);
    expect(store.getActions()).toEqual([]);
  });

  test('never drops a call without a batch', async () => {
    const runningCall = createDeferred();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => runningCall.promise);
    renderAtlasToolsProvider();

    const runningResult = atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    await act(async () => {});
    const newerResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] }, { batch: 'reply-2' });
    runningCall.resolve(toolResult('Moved.'));

    await expect(runningResult).resolves.toEqual(toolResult('Moved.'));
    await expect(newerResult).resolves.toEqual(toolResult('Done.'));
  });

  test('cancels a running call when its signal aborts', async () => {
    const controller = new AbortController();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => new Promise(() => {}));
    renderAtlasToolsProvider();

    const result = atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS, { signal: controller.signal });
    await act(async () => {});
    controller.abort();

    expect(readStatus(await result)).toBe(TOOL_STATUSES.CANCELLED);
  });

  test('cancels a waiting call when its signal aborts, without running it', async () => {
    const controller = new AbortController();
    const firstCall = createDeferred();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => firstCall.promise);
    renderAtlasToolsProvider();

    atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    const waitingResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] }, { signal: controller.signal });
    controller.abort();
    firstCall.resolve(toolResult('Moved.'));

    expect(readStatus(await waitingResult)).toBe(TOOL_STATUSES.CANCELLED);
    expect(HANDLERS_BY_TOOL_NAME['fit-bounds'].handler).not.toHaveBeenCalled();
  });

  test('cancels a call whose signal already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    renderAtlasToolsProvider();

    const result = await atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS, { signal: controller.signal });

    expect(readStatus(result)).toBe(TOOL_STATUSES.CANCELLED);
    expect(HANDLERS_BY_TOOL_NAME['jump-to'].handler).not.toHaveBeenCalled();
  });

  test('moves on from a call that does not finish in time', async () => {
    jest.useFakeTimers();
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => new Promise(() => {}));
    renderAtlasToolsProvider();

    const result = atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    await act(async () => {
      jest.advanceTimersByTime(TOOL_CALL_TIMEOUT_MS);
    });

    expect(readStatus(await result)).toBe(TOOL_STATUSES.TIMEOUT);
    jest.useRealTimers();
  });

  test('resolves a call that throws to a failed result', async () => {
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(async () => {
      throw new Error('The map is gone');
    });
    renderAtlasToolsProvider();

    const result = await atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);

    expect(result).toEqual(toolResult('Failed: The map is gone', TOOL_STATUSES.FAILED));
  });

  test('cancels the running and waiting calls once unmounted', async () => {
    HANDLERS_BY_TOOL_NAME['jump-to'].handler.mockImplementation(() => new Promise(() => {}));
    const { unmount } = renderAtlasToolsProvider();

    const runningResult = atlasTools.callTool('jump-to', JUMP_TO_ARGUMENTS);
    const waitingResult = atlasTools.callTool('fit-bounds', { bbox: [1, 1, 2, 2] });
    await act(async () => {});
    unmount();

    expect(readStatus(await runningResult)).toBe(TOOL_STATUSES.CANCELLED);
    expect(readStatus(await waitingResult)).toBe(TOOL_STATUSES.CANCELLED);
    await waitFor(() => expect(HANDLERS_BY_TOOL_NAME['fit-bounds'].handler).not.toHaveBeenCalled());
  });

  describe('readBrowserHistoryEntry', () => {
    afterEach(() => {
      window.history.replaceState(null, '', '/');
    });

    test('reads the browser\'s current entry as BrowserRouter stores it', () => {
      window.history.pushState({ idx: 1, key: 'entry-1', usr: { atlasCamera: { zoom: 12 } } }, '', '/events/1?a=1#top');

      expect(readBrowserHistoryEntry()).toEqual({
        hash: '#top',
        key: 'entry-1',
        pathname: '/events/1',
        search: '?a=1',
        state: { atlasCamera: { zoom: 12 } },
      });
    });

    test('gives the entry the page opened on the key React Router gives it', () => {
      window.history.replaceState(null, '', '/patrols');

      expect(readBrowserHistoryEntry())
        .toEqual({ hash: '', key: 'default', pathname: '/patrols', search: '', state: null });
    });

    test('matches the location BrowserRouter renders under a route prefix, after a push and after a Back', async () => {
      let readPrefixedBrowserHistoryEntry;
      jest.isolateModules(() => {
        jest.doMock('../constants', () => ({
          ...jest.requireActual('../constants'),
          REACT_APP_ROUTE_PREFIX: '/site/',
        }));
        readPrefixedBrowserHistoryEntry = require('./').readBrowserHistoryEntry;
      });
      window.history.replaceState(null, '', '/site/events');
      let location, navigate;
      const LocationReader = () => {
        location = pick(useLocation(), ['hash', 'key', 'pathname', 'search', 'state']);
        navigate = useNavigate();

        return null;
      };
      renderWithoutRouter(<BrowserRouter basename="/site/"><LocationReader /></BrowserRouter>);

      await act(async () => navigate('/events/1?a=1#top', { state: { atlasCamera: { zoom: 12 } } }));

      expect(location).toEqual({
        hash: '#top',
        key: expect.any(String),
        pathname: '/events/1',
        search: '?a=1',
        state: { atlasCamera: { zoom: 12 } },
      });
      expect(readPrefixedBrowserHistoryEntry()).toEqual(location);

      await act(async () => {
        const poppingState = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
        window.history.back();
        await poppingState;
      });

      expect(location).toMatchObject({ pathname: '/events', state: null });
      expect(readPrefixedBrowserHistoryEntry()).toEqual(location);
    });
  });
});
