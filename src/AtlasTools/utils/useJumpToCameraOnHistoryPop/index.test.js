import { useNavigate } from 'react-router';

import { act, render } from '../../../test-utils';
import { ATLAS_CAMERA_STATE_KEY } from '../constants';
import { createMapMock } from '../../../__test-helpers/mocks';

import { MapContext } from '../../../MapContext';
import useJumpToCameraOnHistoryPop from './';

const ZERO_PADDING = { bottom: 0, left: 0, right: 0, top: 0 };

describe('AtlasTools - utils - useJumpToCameraOnHistoryPop', () => {
  let map, routerNavigate;
  beforeEach(() => {
    map = createMapMock({ jumpTo: jest.fn() });
  });

  const HistoryPopReader = () => {
    routerNavigate = useNavigate();
    useJumpToCameraOnHistoryPop();

    return null;
  };

  const renderUseJumpToCameraOnHistoryPop = (initialEntries) => render(<MapContext.Provider value={map}>
    <HistoryPopReader />
  </MapContext.Provider>, { initialEntries });

  const entry = (pathname, center, zoom) => ({ pathname, state: { [ATLAS_CAMERA_STATE_KEY]: { center, zoom } } });

  test('puts the camera where an entry stored it on Back, without any padding shifting it', async () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    await act(async () => routerNavigate('/events/1', { state: { [ATLAS_CAMERA_STATE_KEY]: { center: [37, -2], zoom: 14 } } }));
    await act(async () => routerNavigate(-1));

    expect(map.jumpTo).toHaveBeenCalledTimes(1);
    expect(map.jumpTo).toHaveBeenCalledWith({ center: [36, -1], padding: ZERO_PADDING, retainPadding: false, zoom: 10 });
  });

  test('puts the camera back on Forward', async () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    await act(async () => routerNavigate('/events/1', { state: { [ATLAS_CAMERA_STATE_KEY]: { center: [37, -2], zoom: 14 } } }));
    await act(async () => routerNavigate(-1));
    await act(async () => routerNavigate(1));

    expect(map.jumpTo).toHaveBeenLastCalledWith({ center: [37, -2], padding: ZERO_PADDING, retainPadding: false, zoom: 14 });
  });

  test('leaves the camera alone for the entry the app opened on', () => {
    renderUseJumpToCameraOnHistoryPop([entry('/events', [36, -1], 10)]);

    expect(map.jumpTo).not.toHaveBeenCalled();
  });

  test('leaves the camera alone for pushed entries and entries without a camera', async () => {
    renderUseJumpToCameraOnHistoryPop(['/events']);

    await act(async () => routerNavigate('/events/1', { state: { [ATLAS_CAMERA_STATE_KEY]: { center: [37, -2], zoom: 14 } } }));
    await act(async () => routerNavigate(-1));

    expect(map.jumpTo).not.toHaveBeenCalled();
  });
});
