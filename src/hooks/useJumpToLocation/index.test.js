import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { render, waitFor } from '@testing-library/react';
import { useLocation as useRouterLocation } from 'react-router';

import { createMapMock } from '../../__test-helpers/mocks';
import {
  EXPANDED_VERTICAL_NAV_WIDTH_PIXELS,
  SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS,
  SIDEBAR_WIDTH_PIXELS,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../../constants';
import { MapContext } from '../../MapContext';
import { mockStore } from '../../__test-helpers/MockStore';
import useJumpToLocation from './';
import { useMatchMedia } from '../';

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useLocation: jest.fn(),
}));

jest.mock('../', () => ({
  ...jest.requireActual('../'),
  useMatchMedia: jest.fn(),
}));

const SIDEBAR_DETAIL_VIEW_OFFSET_PIXELS = SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS + VERTICAL_NAV_RAIL_WIDTH_PIXELS;
const SIDEBAR_TAB_OFFSET_PIXELS = SIDEBAR_WIDTH_PIXELS + VERTICAL_NAV_RAIL_WIDTH_PIXELS;

describe('useJumpToLocation', () => {
  let map, store, useRouterLocationMock, useMatchMediaMock;
  beforeEach(() => {
    store = { view: { sideBar: { isNavigationMenuExpanded: false }, userPreferences: {} } };
    useRouterLocationMock = jest.fn(() => ({ pathname: '/' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);
    useMatchMediaMock = jest.fn(() => true);
    useMatchMedia.mockImplementation(useMatchMediaMock);
    jest.useFakeTimers();
    map = createMapMock();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const TestComponent = ({ coordinates, options, zoom }) => {
    const jumpToLocation = useJumpToLocation();
    useEffect(() => { jumpToLocation(coordinates, zoom, options); }, [jumpToLocation, coordinates, options, zoom]);
    return null;
  };

  const renderTestComponent = (coords, zoom = 15, options) => render(
    <Provider store={mockStore(store)}>
      <MapContext.Provider value={map}>
        <TestComponent coordinates={coords} options={options} zoom={zoom} />
      </MapContext.Provider>
    </Provider>
  );

  test('fits the bounds of the coordinates in the map when there are multiple coordinates', async () => {
    const coordinates = [
      [-104.19557197413907, 20.75709101172957],
      [-105.19557197413907, 21.75709101172957],
    ];

    renderTestComponent(coordinates);

    await waitFor(() => {
      expect(map.fitBounds).toHaveBeenCalledTimes(1);
      expect(map.fitBounds).toHaveBeenCalledWith([
        [-105.19557197413907, 20.75709101172957],
        [-104.19557197413907, 21.75709101172957],
      ], { linear: true, padding: { top: 12, right: 90, bottom: 12, left: 12 }, speed: 200 });
    });
  });

  test('adds a bottom inset to the bottom padding of the bounds it fits, without passing it on', async () => {
    const coordinates = [
      [-104.19557197413907, 20.75709101172957],
      [-105.19557197413907, 21.75709101172957],
    ];

    renderTestComponent(coordinates, 15, { bottomInsetPixels: 84, maxZoom: 17 });

    await waitFor(() => {
      expect(map.fitBounds).toHaveBeenCalledWith([
        [-105.19557197413907, 20.75709101172957],
        [-104.19557197413907, 21.75709101172957],
      ], { linear: true, maxZoom: 17, padding: { bottom: 96, left: 12, right: 90, top: 12 }, speed: 200 });
    });
  });

  test('eases to the coordinates when they are a single item array', async () => {
    const coordinates = [[-104.19557197413907, 20.75709101172957]];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledTimes(1);
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 90, bottom: 12, left: 12 },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('flies to the coordinates instead of easing when asked for a flight', async () => {
    renderTestComponent([-104.19557197413907, 20.75709101172957], 20, { isFlight: true, offset: [0, 10] });

    await waitFor(() => {
      expect(map.flyTo).toHaveBeenCalledTimes(1);
      expect(map.flyTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        offset: [0, 10],
        padding: { top: 12, right: 90, bottom: 12, left: 12 },
        speed: 4,
        zoom: 20,
      });
    });
    expect(map.easeTo).not.toHaveBeenCalled();
  });

  test('adds a bottom inset to the bottom padding when it eases, without passing it on', async () => {
    renderTestComponent([-104.19557197413907, 20.75709101172957], 12, { bottomInsetPixels: 84 });

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { bottom: 96, left: 12, right: 90, top: 12 },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('adds a bottom inset to the bottom padding when it flies, without passing it on', async () => {
    renderTestComponent([-104.19557197413907, 20.75709101172957], 12, { bottomInsetPixels: 84, isFlight: true });

    await waitFor(() => {
      expect(map.flyTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { bottom: 96, left: 12, right: 90, top: 12 },
        speed: 4,
        zoom: 12,
      });
    });
  });

  test('fits multi-dimensional coordinates into map boundaries', async () => {
    const mapBoundaries = {
      start: [-104.19557197413907, 20.75709101172957],
      end: [-45.19557197413907, 65.75709101172957]
    };
    const { start: startingMapBoundary, end: endingMapBoundary } = mapBoundaries;
    const coordinates = [startingMapBoundary, [ endingMapBoundary, [-55.19557197413907, 33.75709101172957], [-66.19557197413907, 26.75709101172957]]];

    renderTestComponent(coordinates);

    await waitFor(() => {
      const mapBoundariesParam = [
        [startingMapBoundary[0], startingMapBoundary[1]],
        [endingMapBoundary[0], endingMapBoundary[1]],
      ];
      const mapConfigsParam = {
        linear: true,
        padding: {
          bottom: 12,
          left: 12,
          right: 90,
          top: 12
        },
        speed: 200
      };
      expect(map.fitBounds).toHaveBeenCalledTimes(1);
      expect(map.fitBounds).toHaveBeenCalledWith(mapBoundariesParam, mapConfigsParam);
    });
  });

  test('fits the bounds of deeply nested polygon rings', async () => {
    const coordinates = [
      [[-104.19557197413907, 20.75709101172957], [-90.19557197413907, 30.75709101172957]],
      [[-45.19557197413907, 65.75709101172957], [-66.19557197413907, 26.75709101172957]],
    ];

    renderTestComponent(coordinates);

    await waitFor(() => {
      expect(map.fitBounds).toHaveBeenCalledTimes(1);
      expect(map.fitBounds).toHaveBeenCalledWith([
        [-104.19557197413907, 20.75709101172957],
        [-45.19557197413907, 65.75709101172957],
      ], { linear: true, padding: { top: 12, right: 90, bottom: 12, left: 12 }, speed: 200 });
    });
  });

  test('sets the zooms and eases to the coordinates when they are not an array', async () => {
    const coordinates = [-104.19557197413907, 20.75709101172957];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledTimes(1);
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 90, bottom: 12, left: 12 },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('sets the right padding if a sidebar tab is open', async () => {
    useRouterLocationMock = jest.fn(() => ({ pathname: '/events' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);

    const coordinates = [-104.19557197413907, 20.75709101172957];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledTimes(1);
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 90, bottom: 12, left: SIDEBAR_TAB_OFFSET_PIXELS },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('pads for the expanded main menu instead of the rail when a sidebar tab is open', async () => {
    useRouterLocationMock = jest.fn(() => ({ pathname: '/events' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);
    jest.replaceProperty(window, 'innerWidth', 1440);
    store.view.sideBar.isNavigationMenuExpanded = true;

    const coordinates = [-104.19557197413907, 20.75709101172957];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 90, bottom: 12, left: SIDEBAR_WIDTH_PIXELS + EXPANDED_VERTICAL_NAV_WIDTH_PIXELS },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('pads for the expanded main menu when no sidebar tab is open', async () => {
    store.view.sideBar.isNavigationMenuExpanded = true;

    const coordinates = [-104.19557197413907, 20.75709101172957];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 90, bottom: 12, left: EXPANDED_VERTICAL_NAV_WIDTH_PIXELS },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('sets the right padding if a sidebar tab is open in detail view', async () => {
    useRouterLocationMock = jest.fn(() => ({ pathname: '/events/123' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);
    jest.replaceProperty(window, 'innerWidth', 1440);

    const coordinates = [-104.19557197413907, 20.75709101172957];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledTimes(1);
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 90, bottom: 12, left: SIDEBAR_DETAIL_VIEW_OFFSET_PIXELS },
        speed: 200,
        zoom: 12,
      });
    });
  });

  test('keeps the bounds it fits clear of an open sidebar', async () => {
    useRouterLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);
    jest.replaceProperty(window, 'innerWidth', 1440);

    const coordinates = [
      [-104.19557197413907, 20.75709101172957],
      [-105.19557197413907, 21.75709101172957],
    ];

    renderTestComponent(coordinates);

    await waitFor(() => {
      expect(map.fitBounds).toHaveBeenCalledTimes(1);
      expect(map.fitBounds).toHaveBeenCalledWith([
        [-105.19557197413907, 20.75709101172957],
        [-104.19557197413907, 21.75709101172957],
      ], {
        linear: true,
        padding: { top: 12, right: 90, bottom: 12, left: SIDEBAR_DETAIL_VIEW_OFFSET_PIXELS },
        speed: 200,
      });
    });
  });

  test('leaves the map room to fit into when the sidebar takes up most of the window', async () => {
    useRouterLocationMock = jest.fn(() => ({ pathname: '/patrols/123' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);
    jest.replaceProperty(window, 'innerWidth', 700);

    const coordinates = [
      [-104.19557197413907, 20.75709101172957],
      [-105.19557197413907, 21.75709101172957],
    ];

    renderTestComponent(coordinates);

    await waitFor(() => {
      expect(map.fitBounds).toHaveBeenCalledTimes(1);
      expect(map.fitBounds).toHaveBeenCalledWith([
        [-105.19557197413907, 20.75709101172957],
        [-104.19557197413907, 21.75709101172957],
      ], { linear: true, padding: { top: 12, right: 90, bottom: 12, left: 460 }, speed: 200 });
    });
  });

  test('uses standard padding with the sidebar open if it is a small device', async () => {
    useRouterLocationMock = jest.fn(() => ({ pathname: '/events/123' }),);
    useRouterLocation.mockImplementation(useRouterLocationMock);
    useMatchMediaMock = jest.fn(() => false);
    useMatchMedia.mockImplementation(useMatchMediaMock);

    const coordinates = [-104.19557197413907, 20.75709101172957];

    renderTestComponent(coordinates, 12);

    await waitFor(() => {
      expect(map.easeTo).toHaveBeenCalledTimes(1);
      expect(map.easeTo).toHaveBeenCalledWith({
        center: [-104.19557197413907, 20.75709101172957],
        padding: { top: 12, right: 12, bottom: 12, left: 12 },
        speed: 200,
        zoom: 12,
      });
    });
  });
});
