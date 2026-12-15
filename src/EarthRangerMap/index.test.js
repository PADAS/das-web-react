import { Provider } from 'react-redux';

import { act, render, screen, within } from '../test-utils';
import { mockStore } from '../__test-helpers/MockStore';

import EarthRangerMap from './';

const mockMapEventHandlers = {};
const mockZoomControlOnAdd = jest.fn();
const mockZoomControlOnRemove = jest.fn();
jest.mock('mapbox-gl', () => ({
  ...jest.requireActual('mapbox-gl'),
  Map: class {
    constructor({ container } = {}) {
      container?.insertAdjacentHTML(
        'beforeend',
        '<div class="mapboxgl-ctrl">'
          + '<a aria-label="Mapbox homepage" class="mapboxgl-ctrl-logo" href="https://www.mapbox.com/"></a>'
          + '</div>'
      );
    }

    addControl() {}
    addImage() {}
    loadImage() {}
    on(eventName, handler) { mockMapEventHandlers[eventName] = handler; }
  },
  NavigationControl: class {
    onAdd() { return mockZoomControlOnAdd(); }
    onRemove() { mockZoomControlOnRemove(); }
  },
}));

jest.mock('../BaseLayerRenderer', () => () => null);

jest.mock('../MapTerrain', () => () => null);

jest.mock('../SkyLayer', () => () => null);

describe('EarthRangerMap', () => {
  let store;
  beforeEach(() => {
    store = { data: { mapPosition: {}, token: {} }, view: { currentBaseLayer: null } };

    mockZoomControlOnAdd.mockImplementation(() => {
      const zoomControlElement = document.createElement('div');
      zoomControlElement.innerHTML = '<button class="mapboxgl-ctrl-zoom-in" type="button">Zoom in</button>'
        + '<button class="mapboxgl-ctrl-zoom-out" type="button">Zoom out</button>';
      return zoomControlElement;
    });
  });

  const renderEarthRangerMap = async (props = {}) => {
    const renderResult = render(<Provider store={mockStore(store)}>
      <EarthRangerMap controls={<button type="button">Map control</button>} onMapLoaded={jest.fn()} {...props}>
        <button type="button">Map child</button>
      </EarthRangerMap>
    </Provider>);

    await act(async () => mockMapEventHandlers.load({ target: new (jest.requireMock('mapbox-gl').Map)() }));

    return renderResult;
  };

  test('places the zoom control after the map children and controls', async () => {
    await renderEarthRangerMap();

    expect(screen.getAllByRole('button').map((button) => button.textContent))
      .toEqual(['Map child', 'Map control', 'Zoom out', 'Zoom in']);
  });

  test('places the Mapbox logo after the map children and before the map controls', async () => {
    const { container } = await renderEarthRangerMap();

    expect([...container.querySelectorAll('a, button')].map((element) => element.ariaLabel ?? element.textContent))
      .toEqual(['Map child', 'Mapbox homepage', 'Map control', 'Zoom out', 'Zoom in']);
  });

  test('tells its overlays how much of the map the sidebar covers', async () => {
    const { container } = await renderEarthRangerMap({ sidebarOffsetPixels: 420 });

    expect(container.querySelector('.map-wrapper')).toHaveStyle({ '--sidebar-offset': '420px' });
  });

  test('places zoom out before zoom in, as they show', async () => {
    await renderEarthRangerMap();

    const zoomButtons = within(screen.getByRole('button', { name: 'Zoom in' }).parentElement).getAllByRole('button');

    expect(zoomButtons.map((zoomButton) => zoomButton.textContent)).toEqual(['Zoom out', 'Zoom in']);
  });

  test('takes the zoom buttons out of reach while the map is locked', async () => {
    const { container } = await renderEarthRangerMap({ isLocked: true });

    expect(container.querySelector('.map-zoom-control')).toHaveAttribute('inert');
  });

  test('keeps the zoom buttons within reach while the map is unlocked', async () => {
    const { container } = await renderEarthRangerMap();

    expect(container.querySelector('.map-zoom-control')).not.toHaveAttribute('inert');
  });

  test('removes the zoom control from the map when it unmounts', async () => {
    const { unmount } = await renderEarthRangerMap();
    mockZoomControlOnRemove.mockClear();

    unmount();

    expect(mockZoomControlOnRemove).toHaveBeenCalledTimes(1);
  });
});
