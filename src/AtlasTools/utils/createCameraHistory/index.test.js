import { useContext, useEffect, useMemo, useRef } from 'react';
import { UNSAFE_NavigationContext, useLocation, useNavigate } from 'react-router';

import { act, render, waitFor } from '../../../test-utils';
import { ATLAS_CAMERA_STATE_KEY, MOVE_END_TIMEOUT_MS } from '../constants';
import { FIRST_HISTORY_ENTRY_STATE_KEY } from '../../../constants';
import { createAnimatedMapMock, MAP_ANIMATION_DURATION_MS, MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';
import { createAtlasToolsEnvironment } from '../../../__test-helpers/atlasTools';

import createCameraHistory from './';

const START_CAMERA = { bearing: 0, center: [36, -1], pitch: 0, zoom: 10 };

describe('AtlasTools - utils - createCameraHistory', () => {
  let cameraHistory, location, map, routerNavigate;
  beforeEach(() => {
    map = createAnimatedMapMock(START_CAMERA);
  });

  const CameraHistoryReader = () => {
    location = useLocation();
    routerNavigate = useNavigate();

    const navigator = useContext(UNSAFE_NavigationContext).navigator;

    const environmentRef = useRef({});

    cameraHistory = useMemo(() => createCameraHistory(() => environmentRef.current), []);

    useEffect(() => {
      environmentRef.current = { location, map, readHistoryEntry: () => navigator.location, routerNavigate };
    });

    return null;
  };

  const renderCameraHistory = (initialEntries = ['/events?search=1#top']) => render(<CameraHistoryReader />, {
    initialEntries,
  });

  const toCamera = (center, zoom) => ({ bearing: 0, center, pitch: 0, zoom });

  const flyTo = (center, zoom) => () => map.flyTo({ center, zoom });

  const moveInBatch = async (batch, performMove) => {
    await act(async () => {
      await cameraHistory.move(cameraHistory.begin(batch), performMove);
    });
  };

  const startMove = (batch) => {
    let moving;
    act(() => {
      moving = cameraHistory.move(cameraHistory.begin(batch), () => {});
    });

    return moving;
  };

  const landMove = (moving, center, zoom) => act(async () => {
    map.jumpTo({ center, zoom });
    await moving;
  });

  const goBack = () => act(async () => routerNavigate(-1));

  const goForward = () => act(async () => routerNavigate(1));

  const readCamera = () => location.state?.[ATLAS_CAMERA_STATE_KEY];

  test('pushes an entry with the camera a move ends at, after storing the one it started from', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(readCamera()).toEqual(toCamera([37, -2], 14));
    expect(location.pathname).toBe('/events');
    expect(location.search).toBe('?search=1');
    expect(location.hash).toBe('#top');

    await goBack();

    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('keeps the state the entries already had', async () => {
    renderCameraHistory();
    await act(async () => routerNavigate('/events', { replace: true, state: { comesFromLngLatRedirection: true } }));

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(location.state).toEqual({
      [ATLAS_CAMERA_STATE_KEY]: toCamera([37, -2], 14),
      comesFromLngLatRedirection: true,
    });
  });

  test('replaces its entry for later moves of the same batch, so one Back undoes the batch', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await moveInBatch('reply-1', flyTo([38, -3], 12));

    expect(readCamera()).toEqual(toCamera([38, -3], 12));

    await goBack();

    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('pushes an entry per batch, so Back and Forward step through them', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(readCamera()).toEqual(toCamera([37, -2], 14));

    await goForward();

    expect(readCamera()).toEqual(toCamera([38, -3], 12));
  });

  test('stores where the user left the map before a new batch moves it', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await act(async () => {
      map.jumpTo({ center: [30, 0], zoom: 6 });
    });
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(readCamera()).toEqual(toCamera([30, 0], 6));
  });

  test('stores the camera on the entry a navigation leaves, and replaces the entry it opens', async () => {
    renderCameraHistory();

    let session;
    await act(async () => {
      session = cameraHistory.begin('reply-1');
      cameraHistory.recordNavigation('reply-1', session, () => routerNavigate('/events/1'));
    });
    await act(async () => {
      await cameraHistory.move(session, flyTo([37, -2], 14));
    });

    expect(location.pathname).toBe('/events/1');
    expect(readCamera()).toEqual(toCamera([37, -2], 14));

    await goBack();

    expect(location.pathname).toBe('/events');
    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('leaves the entry Back lands on during a move, and the entries after it, as they were', async () => {
    renderCameraHistory(['/events', '/patrols']);

    const moving = startMove('reply-1');
    await goBack();
    await landMove(moving, [37, -2], 14);

    expect(location.pathname).toBe('/events');
    expect(location.state).toBeNull();

    await goForward();

    expect(location.pathname).toBe('/patrols');
    expect(location.state).toBeNull();
  });

  test('leaves the entry the user navigates to during a move, and the one they left, as they were', async () => {
    renderCameraHistory();

    const moving = startMove('reply-1');
    await act(async () => routerNavigate('/layers'));
    await landMove(moving, [37, -2], 14);

    expect(location.pathname).toBe('/layers');
    expect(location.state).toBeNull();

    await goBack();

    expect(location.pathname).toBe('/events');
    expect(location.state).toBeNull();
  });

  test('starts an entry of its own for a later move of a batch whose entry the user went back from', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    const moving = startMove('reply-1');
    await goBack();
    await landMove(moving, START_CAMERA.center, START_CAMERA.zoom);
    await moveInBatch('reply-1', flyTo([38, -3], 12));

    expect(readCamera()).toEqual(toCamera([38, -3], 12));

    await goBack();

    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('leaves the entry the user navigated to before a tool navigates as it was', async () => {
    renderCameraHistory();

    let session;
    await act(async () => {
      session = cameraHistory.begin('reply-1');
    });
    await act(async () => routerNavigate('/patrols'));
    await act(async () => {
      cameraHistory.recordNavigation('reply-1', session, () => routerNavigate('/events/1'));
    });
    await act(async () => {
      await cameraHistory.move(session, flyTo([37, -2], 14));
    });

    expect(location.pathname).toBe('/events/1');
    expect(readCamera()).toEqual(toCamera([37, -2], 14));

    await goBack();

    expect(location.pathname).toBe('/patrols');
    expect(location.state).toBeNull();
  });

  test('ends an animation already running before it moves, so the camera it stores is its own', async () => {
    renderCameraHistory();
    map.easeTo({ center: [10, 10], zoom: 3 });

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(map.stop).toHaveBeenCalled();
    expect(readCamera()).toEqual(toCamera([37, -2], 14));
  });

  test('stores the camera on the middle entry of a batch that navigates twice', async () => {
    renderCameraHistory();

    await act(async () => {
      const session = cameraHistory.begin('reply-1');
      cameraHistory.recordNavigation('reply-1', session, () => routerNavigate('/events/1'));
    });
    await act(async () => {
      cameraHistory.recordNavigation('reply-1', null, () => routerNavigate('/events/2'));
    });
    await goBack();

    expect(location.pathname).toBe('/events/1');
    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('waits for the moveend of a flight longer than its timeout, so it stores where the flight ends', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
    renderCameraHistory();
    const flyLongerThanTimeout = () => {
      map.isMoving.mockReturnValue(true);
      setTimeout(() => {
        map.isMoving.mockReturnValue(false);
        map.jumpTo({ center: [37, -2], zoom: 14 });
      }, MOVE_END_TIMEOUT_MS * 2);
    };

    await act(async () => {
      const moving = cameraHistory.move(cameraHistory.begin('reply-1'), flyLongerThanTimeout);
      await jest.advanceTimersByTimeAsync(MOVE_END_TIMEOUT_MS * 2);
      await moving;
    });
    jest.useRealTimers();

    expect(readCamera()).toEqual(toCamera([37, -2], 14));
  });

  test('stores and restores the bearing and pitch', async () => {
    map = createAnimatedMapMock({ ...START_CAMERA, bearing: 30, pitch: 45 });
    renderCameraHistory();

    await moveInBatch('reply-1', () => map.flyTo({ bearing: 0, center: [37, -2], pitch: 0, zoom: 14 }));
    await goBack();

    expect(readCamera()).toEqual({ ...START_CAMERA, bearing: 30, pitch: 45 });
  });

  test('stops the flight of a call given up on, so the map does not keep flying to it', async () => {
    const controller = new AbortController();
    renderCameraHistory();

    await act(async () => {
      const moving = cameraHistory.move(cameraHistory.begin('reply-1'), flyTo([37, -2], 14), controller.signal);
      controller.abort();
      await moving;
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, MAP_ANIMATION_DURATION_MS * 2)));

    expect(map.isMoving()).toBe(false);
    expect(map.getZoom()).toBe(12);
  });

  test('writes nothing once a move\'s call is given up on', async () => {
    const controller = new AbortController();
    renderCameraHistory();

    await act(async () => {
      const moving = cameraHistory.move(cameraHistory.begin('reply-1'), flyTo([37, -2], 14), controller.signal);
      controller.abort();
      await moving;
    });

    expect(location.state).toBeNull();
  });

  test('gives a batch begun as soon as a move is given up on the camera from before that move', async () => {
    const controller = new AbortController();
    renderCameraHistory();

    await act(async () => {
      cameraHistory.move(cameraHistory.begin('reply-1'), flyTo([37, -2], 14), controller.signal);
      controller.abort();
      await cameraHistory.move(cameraHistory.begin('reply-2'), flyTo([38, -3], 12));
    });
    await goBack();

    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('marks the entry the app opened on as the first when it replaces it, but not the one it pushes', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(location.state[FIRST_HISTORY_ENTRY_STATE_KEY]).toBeUndefined();

    await goBack();

    expect(location.state[FIRST_HISTORY_ENTRY_STATE_KEY]).toBe(true);
    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('does not mark an entry the user navigated to as the first', async () => {
    renderCameraHistory(['/events', '/patrols']);

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await goBack();

    expect(location.state[FIRST_HISTORY_ENTRY_STATE_KEY]).toBeUndefined();
  });

  test('does not give the camera from before a given-up move to an entry the user navigated to since', async () => {
    const controller = new AbortController();
    renderCameraHistory();

    await act(async () => {
      const moving = cameraHistory.move(cameraHistory.begin('reply-1'), flyTo([37, -2], 14), controller.signal);
      controller.abort();
      await moving;
    });
    await act(async () => routerNavigate('/patrols'));
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(location.pathname).toBe('/patrols');
    expect(readCamera()).toEqual(toCamera([36.5, -1.5], 12));
  });

  test('stores where the user left the map after a given-up move, rather than the camera from before it', async () => {
    const controller = new AbortController();
    renderCameraHistory();

    await act(async () => {
      const moving = cameraHistory.move(cameraHistory.begin('reply-1'), flyTo([37, -2], 14), controller.signal);
      controller.abort();
      await moving;
    });
    await act(async () => {
      map.jumpTo({ center: [30, 0], zoom: 6 });
    });
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(readCamera()).toEqual(toCamera([30, 0], 6));
  });

  test('writes nothing when a batch begins but does not move the map', async () => {
    renderCameraHistory();

    await act(async () => {
      cameraHistory.begin('reply-1');
    });

    expect(location.state).toBeNull();
  });

  test('replaces the entry of an open record rather than pushing one, so Back leaves the record', async () => {
    renderCameraHistory(['/events', '/events/1']);

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(readCamera()).toEqual(toCamera([37, -2], 14));

    await goBack();

    expect(location.pathname).toBe('/events');
  });

  test('stores the camera at the middle of the canvas, whatever padding the map keeps', async () => {
    map = createAnimatedMapMock({ ...START_CAMERA, padding: { bottom: 0, left: 400, right: 0, top: 0 } });
    const canvasCenter = map.unproject([MAP_CANVAS_SIZE.width / 2, MAP_CANVAS_SIZE.height / 2]);
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await goBack();

    expect(readCamera()).toEqual(toCamera([canvasCenter.lng, canvasCenter.lat], START_CAMERA.zoom));
    expect(readCamera().center).not.toEqual(START_CAMERA.center);
  });

  describe('while the app has yet to render the browser\'s entry', () => {
    let environment;
    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
      environment = createAtlasToolsEnvironment({
        location: { hash: '', key: 'default', pathname: '/events', search: '', state: null },
        map,
      });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const jumpTo = (center, zoom) => () => map.jumpTo({ center, zoom });

    const readEntryCameras = () => environment.history.entries.map((entry) => entry.state?.[ATLAS_CAMERA_STATE_KEY]);

    test('leaves the entries as they were when Back is pressed just before a move ends', async () => {
      const patrolsLocation = { hash: '', key: 'patrols', pathname: '/patrols', search: '', state: null };
      environment.history = { entries: [environment.location, patrolsLocation], index: 1 };
      environment.location = patrolsLocation;
      const cameraHistory = environment.cameraHistory;

      const moving = cameraHistory.move(cameraHistory.begin('reply-1'), () => {});
      environment.goBack();
      map.jumpTo({ center: [37, -2], zoom: 14 });
      await moving;

      expect(environment.history.index).toBe(0);
      expect(environment.history.entries.map((entry) => entry.state)).toEqual([null, null]);
    });

    test('writes a later move of a call on the entry its first move opened, with that entry\'s state', async () => {
      const cameraHistory = environment.cameraHistory;
      const session = cameraHistory.begin('reply-1');

      await cameraHistory.move(session, jumpTo([37, -2], 14));
      await cameraHistory.move(session, jumpTo([38, -3], 12));

      expect(environment.history.entries).toHaveLength(2);
      expect(environment.history.entries[1].state).toEqual({ [ATLAS_CAMERA_STATE_KEY]: toCamera([38, -3], 12) });
    });

    test('leaves the entries as they were when Back is pressed between two moves of a call', async () => {
      const cameraHistory = environment.cameraHistory;
      const session = cameraHistory.begin('reply-1');

      await cameraHistory.move(session, jumpTo([37, -2], 14));
      environment.goBack();
      await cameraHistory.move(session, jumpTo([38, -3], 12));

      expect(environment.history.index).toBe(0);
      expect(readEntryCameras()).toEqual([START_CAMERA, toCamera([37, -2], 14)]);
    });

    test('does not mark the entry a tool navigates from as the first when the app opened on another', async () => {
      const cameraHistory = environment.cameraHistory;

      await cameraHistory.move(cameraHistory.begin('reply-1'), jumpTo([37, -2], 14));
      cameraHistory.recordNavigation(
        'reply-1',
        cameraHistory.begin('reply-1'),
        () => environment.routerNavigate('/events/1')
      );

      expect(environment.history.entries.map((entry) => entry.pathname)).toEqual(['/events', '/events', '/events/1']);
      expect(environment.history.entries[0].state[FIRST_HISTORY_ENTRY_STATE_KEY]).toBe(true);
      expect(environment.history.entries[1].state).toEqual({ [ATLAS_CAMERA_STATE_KEY]: toCamera([37, -2], 14) });
    });
  });

  test('moves without touching history when the map is missing', async () => {
    const performMove = jest.fn();
    map = null;
    renderCameraHistory();

    await act(async () => {
      await cameraHistory.move(cameraHistory.begin('reply-1'), performMove);
    });

    expect(performMove).toHaveBeenCalled();
    await waitFor(() => expect(location.state).toBeNull());
  });
});
