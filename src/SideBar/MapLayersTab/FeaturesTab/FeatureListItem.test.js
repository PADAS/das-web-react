import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { act, render, screen } from '../../../test-utils';
import { createMapMock } from '../../../__test-helpers/mocks';
import {
  EXPANDED_VERTICAL_NAV_WIDTH_PIXELS,
  SIDEBAR_WIDTH_PIXELS,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../../../constants';
import getWindowLocation from '../../../utils/getWindowLocation';
import { MapContext } from '../../../MapContext';
import { mockStore } from '../../../__test-helpers/MockStore';

import FeatureListItem from './FeatureListItem';

jest.mock('../../../utils/getWindowLocation', () => jest.fn());

describe('SideBar - MapLayersTab - FeaturesTab - FeatureListItem', () => {
  let map, store;
  beforeEach(() => {
    getWindowLocation.mockReturnValue({ pathname: '/layers' });
    map = createMapMock();
    map.queryRenderedFeatures.mockReturnValue([]);
    store = mockStore({ data: {}, view: { sideBar: { isNavigationMenuExpanded: false }, userPreferences: {} } });
  });

  const renderFeatureListItem = (props = {}) => render(<Provider store={store}>
    <MapContext.Provider value={map}>
      <FeatureListItem bounds={[0, 0, 1, 1]} id="feature-1" name="Northern Fence" {...props} />
    </MapContext.Provider>
  </Provider>);

  test('shows the icon of the feature geometry beside its name', () => {
    renderFeatureListItem({ geometry_type: 'MultiLineString' });

    expect(screen.getByText('Northern Fence')).toContainElement(screen.getByTestId('featureGeometryIcon-lineIcon'));
  });

  test.each([null, undefined])('does not show a geometry icon when the geometry type is %s', (geometryType) => {
    renderFeatureListItem({ geometry_type: geometryType });

    expect(screen.getByText('Northern Fence')).toBeVisible();
    expect(screen.queryByTestId(/^featureGeometryIcon-/)).toBeNull();
  });

  describe('jumping to the feature', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const jumpToFeature = async () => {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

      renderFeatureListItem({ geometry_type: 'Polygon' });

      await user.click(screen.getByRole('button', { name: 'Jump to this location' }));

      act(() => jest.advanceTimersByTime(1200));
    };

    test('fits the map to the feature bounds', async () => {
      await jumpToFeature();

      expect(map.fitBounds).toHaveBeenCalledWith([0, 0, 1, 1], expect.objectContaining({ maxZoom: 16, minZoom: 5 }));
    });

    test('leaves room for the Map Layers panel and the rail beside it', async () => {
      await jumpToFeature();

      expect(map.fitBounds).toHaveBeenCalledWith([0, 0, 1, 1], expect.objectContaining({
        padding: { bottom: 20, left: SIDEBAR_WIDTH_PIXELS + VERTICAL_NAV_RAIL_WIDTH_PIXELS + 20, right: 20, top: 20 },
      }));
    });

    test('leaves room for the expanded main menu instead of the rail', async () => {
      store = mockStore({ data: {}, view: { sideBar: { isNavigationMenuExpanded: true }, userPreferences: {} } });

      await jumpToFeature();

      expect(map.fitBounds).toHaveBeenCalledWith([0, 0, 1, 1], expect.objectContaining({
        padding: { bottom: 20, left: SIDEBAR_WIDTH_PIXELS + EXPANDED_VERTICAL_NAV_WIDTH_PIXELS + 20, right: 20, top: 20 },
      }));
    });

    test('leaves the map room to fit into when the sidebar takes up most of the window', async () => {
      store = mockStore({ data: {}, view: { sideBar: { isNavigationMenuExpanded: true }, userPreferences: {} } });
      jest.replaceProperty(window, 'innerWidth', 850);

      await jumpToFeature();

      expect(map.fitBounds).toHaveBeenCalledWith([0, 0, 1, 1], expect.objectContaining({
        padding: { bottom: 20, left: 680, right: 20, top: 20 },
      }));
    });

    test('opens the feature popup at the center of its bounds, with the geometry type of the feature', async () => {
      await jumpToFeature();

      expect(store.getActions()).toContainEqual({
        payload: {
          data: {
            coordinates: [0.5, 0.5],
            geometryType: 'Polygon',
            properties: { id: 'feature-1', name: 'Northern Fence' },
          },
          type: 'feature-symbol',
        },
        type: 'SHOW_POPUP',
      });
    });
  });
});
