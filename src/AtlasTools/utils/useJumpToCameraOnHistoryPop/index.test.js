import { useNavigate } from 'react-router';

import { act, render } from '../../../test-utils';
import { ATLAS_CAMERA_STATE_KEY } from '../constants';
import { createAnimatedMapMock, MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';

import { MapContext } from '../../../MapContext';
import useJumpToCameraOnHistoryPop from './';

const MAP_PADDING = { bottom: 12, left: 400, right: 90, top: 12 };
const START_CAMERA = { center: [0, 0], zoom: 5 };

describe('AtlasTools - utils - useJumpToCameraOnHistoryPop', () => {
  let map, routerNavigate;
  beforeEach(() => {
    map = createAnimatedMapMock({ ...START_CAMERA, padding: MAP_PADDING });
  });

  const HistoryPopReader = () => {
    routerNavigate = useNavigate();
    useJumpToCameraOnHistoryPop();

    return null;
  };

  const renderUseJumpToCameraOnHistoryPop = (initialEntries) => render(<MapContext.Provider value={map}>
    <HistoryPopReader />
  </MapContext.Provider>, { initialEntries });

  const cameraState = (center, zoom) => ({ [ATLAS_CAMERA_STATE_KEY]: { center, zoom } });

  const entry = (pathname, center, zoom) => ({ pathname, state: cameraState(center, zoom) });

  const readCanvasCamera = () => {
    const center = map.unproject([MAP_CANVAS_SIZE.width / 2, MAP_CANVAS_SIZE.height / 2]);

    return { center: [center.lng, center.lat], zoom: map.getZoom() };
  };

  test('puts the middle of the canvas where an entry stored it on Back, keeping the map\'s padding', async () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    await act(async () => routerNavigate('/events/1', { state: cameraState([37, -2], 14) }));
    await act(async () => routerNavigate(-1));

    expect(readCanvasCamera()).toEqual({ center: [36, -1], zoom: 10 });
    expect(map.getPadding()).toEqual(MAP_PADDING);
  });

  test('puts the camera back on Forward', async () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    await act(async () => routerNavigate('/events/1', { state: cameraState([37, -2], 14) }));
    await act(async () => routerNavigate(-1));
    await act(async () => routerNavigate(1));

    expect(readCanvasCamera()).toEqual({ center: [37, -2], zoom: 14 });
  });

  test('puts the bearing and pitch an entry stored back on Back', async () => {
    renderUseJumpToCameraOnHistoryPop([{
      pathname: '/events',
      state: { [ATLAS_CAMERA_STATE_KEY]: { bearing: 30, center: [36, -1], pitch: 45, zoom: 10 } },
    }]);

    await act(async () => routerNavigate('/events/1', { state: cameraState([37, -2], 14) }));
    await act(async () => routerNavigate(-1));

    expect(map.getBearing()).toBe(30);
    expect(map.getPitch()).toBe(45);
  });

  test('returns to the pre-reply camera on Back from a record Atlas opened, even after the user panned', async () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    await act(async () => routerNavigate('/events/1', { state: cameraState([37, -2], 14) }));
    await act(async () => {
      map.jumpTo({ center: [20, 5], zoom: 8 });
    });
    await act(async () => routerNavigate(-1));

    expect(readCanvasCamera()).toEqual({ center: [36, -1], zoom: 10 });
  });

  test('leaves the camera alone for the entry the app opened on', () => {
    const cameraBefore = readCanvasCamera();

    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    expect(readCanvasCamera()).toEqual(cameraBefore);
  });

  test('leaves the camera alone on Back to an entry without a camera', async () => {
    renderUseJumpToCameraOnHistoryPop(['/events']);
    const cameraBefore = readCanvasCamera();

    await act(async () => routerNavigate('/events/1', { state: cameraState([37, -2], 14) }));
    await act(async () => routerNavigate(-1));

    expect(readCanvasCamera()).toEqual(cameraBefore);
  });

  test('leaves the camera alone on Back from an entry the user opened, which holds no camera', async () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);
    const cameraBefore = readCanvasCamera();

    await act(async () => routerNavigate('/patrols'));
    await act(async () => routerNavigate(-1));

    expect(readCanvasCamera()).toEqual(cameraBefore);
  });
});
