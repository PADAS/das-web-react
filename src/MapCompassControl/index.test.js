import { createMapMock } from '../__test-helpers/mocks';
import { MapContext } from '../MapContext';
import { render, screen } from '../test-utils';

import MapCompassControl from './';

const mockOnAdd = jest.fn();
const mockOnRemove = jest.fn();
jest.mock('mapbox-gl', () => ({
  ...jest.requireActual('mapbox-gl'),
  NavigationControl: class {
    onAdd(map) { return mockOnAdd(map); }
    onRemove() { mockOnRemove(); }
  },
}));

describe('MapCompassControl', () => {
  let map;
  beforeEach(() => {
    map = createMapMock();

    mockOnAdd.mockImplementation(() => {
      const compassButton = document.createElement('button');
      compassButton.setAttribute('aria-label', 'Reset bearing to north');
      return compassButton;
    });
  });

  const renderMapCompassControl = (props = {}) => render(<MapContext.Provider value={map}>
    <MapCompassControl {...props} />
  </MapContext.Provider>);

  test('shows the Mapbox compass inside its own container', () => {
    renderMapCompassControl({ className: 'map-compass-control' });

    expect(screen.getByRole('button', { name: 'Reset bearing to north' }).parentElement)
      .toHaveClass('map-compass-control');
  });

  test('passes other props to its container', () => {
    renderMapCompassControl({ 'data-testid': 'mapCompassControl-container' });

    expect(screen.getByRole('button', { name: 'Reset bearing to north' }).parentElement)
      .toHaveAttribute('data-testid', 'mapCompassControl-container');
  });

  test('adds the compass to the map from the context', () => {
    renderMapCompassControl();

    expect(mockOnAdd).toHaveBeenCalledWith(map);
  });

  test('removes the compass from the map when it unmounts', () => {
    const { unmount } = renderMapCompassControl();
    mockOnRemove.mockClear();

    unmount();

    expect(mockOnRemove).toHaveBeenCalledTimes(1);
  });
});
