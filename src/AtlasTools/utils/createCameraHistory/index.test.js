import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { act, render, waitFor } from '../../../test-utils';
import { ATLAS_CAMERA_STATE_KEY } from '../constants';
import { createAnimatedMapMock, MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';

import createCameraHistory from './';

const START_CAMERA = { center: [36, -1], zoom: 10 };

describe('AtlasTools - utils - createCameraHistory', () => {
  let cameraHistory, location, map, routerNavigate;
  beforeEach(() => {
    map = createAnimatedMapMock(START_CAMERA);
  });

  const CameraHistoryReader = () => {
    location = useLocation();
    routerNavigate = useNavigate();

    const environmentRef = useRef({});

    cameraHistory = useMemo(() => createCameraHistory(() => environmentRef.current), []);

    useEffect(() => {
      environmentRef.current = { location, map, routerNavigate };
    });

    return null;
  };

  const renderCameraHistory = (initialEntries = ['/events?search=1#top']) => render(<CameraHistoryReader />, {
    initialEntries,
  });

  const flyTo = (center, zoom) => () => map.flyTo({ center, zoom });

  const moveInBatch = async (batch, performMove) => {
    await act(async () => {
      await cameraHistory.move(cameraHistory.begin(batch), performMove);
    });
  };

  const goBack = () => act(async () => routerNavigate(-1));

  const goForward = () => act(async () => routerNavigate(1));

  const readCamera = () => location.state?.[ATLAS_CAMERA_STATE_KEY];

  test('pushes an entry with the camera a move ends at, after storing the one it started from', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(readCamera()).toEqual({ center: [37, -2], zoom: 14 });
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
      [ATLAS_CAMERA_STATE_KEY]: { center: [37, -2], zoom: 14 },
      comesFromLngLatRedirection: true,
    });
  });

  test('replaces its entry for later moves of the same batch, so one Back undoes the batch', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await moveInBatch('reply-1', flyTo([38, -3], 12));

    expect(readCamera()).toEqual({ center: [38, -3], zoom: 12 });

    await goBack();

    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('pushes an entry per batch, so Back and Forward step through them', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(readCamera()).toEqual({ center: [37, -2], zoom: 14 });

    await goForward();

    expect(readCamera()).toEqual({ center: [38, -3], zoom: 12 });
  });

  test('stores where the user left the map before a new batch moves it', async () => {
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await act(async () => {
      map.jumpTo({ center: [30, 0], zoom: 6 });
    });
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(readCamera()).toEqual({ center: [30, 0], zoom: 6 });
  });

  test('stores the camera on the entry a navigation leaves, and replaces the entry it opens', async () => {
    renderCameraHistory();

    let session;
    await act(async () => {
      session = cameraHistory.begin('reply-1');
      cameraHistory.recordNavigation('reply-1', session);
    });
    await act(async () => routerNavigate('/events/1'));
    await act(async () => {
      await cameraHistory.move(session, flyTo([37, -2], 14));
    });

    expect(location.pathname).toBe('/events/1');
    expect(readCamera()).toEqual({ center: [37, -2], zoom: 14 });

    await goBack();

    expect(location.pathname).toBe('/events');
    expect(readCamera()).toEqual(START_CAMERA);
  });

  test('ends an animation already running before it moves, so the camera it stores is its own', async () => {
    renderCameraHistory();
    map.easeTo({ center: [10, 10], zoom: 3 });

    await moveInBatch('reply-1', flyTo([37, -2], 14));

    expect(map.stop).toHaveBeenCalled();
    expect(readCamera()).toEqual({ center: [37, -2], zoom: 14 });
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

  test('gives a batch begun while a given-up move still runs the camera from before that move', async () => {
    const controller = new AbortController();
    renderCameraHistory();

    await act(async () => {
      cameraHistory.move(cameraHistory.begin('reply-1'), flyTo([37, -2], 14), controller.signal);
      controller.abort();
    });
    await moveInBatch('reply-2', flyTo([38, -3], 12));
    await goBack();

    expect(readCamera()).toEqual(START_CAMERA);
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

    expect(readCamera()).toEqual({ center: [37, -2], zoom: 14 });

    await goBack();

    expect(location.pathname).toBe('/events');
  });

  test('stores the camera at the middle of the canvas, whatever padding the map keeps', async () => {
    map = createAnimatedMapMock({ ...START_CAMERA, padding: { bottom: 0, left: 400, right: 0, top: 0 } });
    const canvasCenter = map.unproject([MAP_CANVAS_SIZE.width / 2, MAP_CANVAS_SIZE.height / 2]);
    renderCameraHistory();

    await moveInBatch('reply-1', flyTo([37, -2], 14));
    await goBack();

    expect(readCamera()).toEqual({ center: [canvasCenter.lng, canvasCenter.lat], zoom: START_CAMERA.zoom });
    expect(readCamera().center).not.toEqual(START_CAMERA.center);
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
