import isString from 'lodash/isString';

const mapControls = ['boxZoom', 'scrollZoom', 'dragPan', 'dragRotate', 'touchZoomRotate', 'touchZoomRotate', 'doubleClickZoom', 'keyboard'];

export const createMapMock = (override = {}) => {
  let boundEvents = [];

  const mockMap = {
    ...mapControls.reduce((accumulator, control) => {
      accumulator[control] = {
        enable: jest.fn(),
        disable: jest.fn(),
      };
      return accumulator;
    }, {}),
    addSource: jest.fn(),
    getBearing: jest.fn(() => 0),
    getPitch: jest.fn(() => 0),
    getBounds: jest.fn().mockReturnValue({
      _ne: { lat: -2.8749870286402768, lng: 37.55610681436622 },
      _sw: { lat: -3.480332977332381, lng: 36.96196978906826 },
    }),
    getCenter: jest.fn(() => ({ lng: 0, lat: 0 })),
    getContainer: jest.fn(() => document.createElement('div')),
    getCanvas: jest.fn(),
    getCanvasContainer: jest.fn(() => document.createElement('div')),
    setFilter: jest.fn(),
    removeSource: jest.fn(),
    addLayer: jest.fn(),
    _addMarker: jest.fn(),
    moveLayer: jest.fn(),
    removeLayer: jest.fn(),
    removeFeatureState: jest.fn(),
    setFeatureState: jest.fn(),
    transform: {
      center: {},
      renderWorldCopies: jest.fn(),
    },
    on: jest.fn((name, ...rest) => {
      const layerId = isString(rest[0]) ? rest[0] : '';
      const callback = layerId ? rest[1] : rest[0];

      const eventId = `${name}-${layerId}`;

      boundEvents.push({ callback: callback, id: eventId });
    }),
    once: jest.fn(),
    off: jest.fn((name, ...rest) => {
      const layerId = isString(rest[0]) ? rest[0] : '';
      const callback = layerId ? rest[1] : rest[0];

      const eventId = `${name}-${layerId}`;

      boundEvents = boundEvents.filter((boundEvent) => boundEvent.id !== eventId || boundEvent.callback !== callback);
    }),
    setLayerZoomRange: jest.fn(),
    getLayer: jest.fn(),
    getLayoutProperty: jest.fn(function (layerId, property) {
      if (!this.getLayer(layerId)) {
        throw new Error(`The layer '${layerId}' does not exist in the map's style and cannot be queried for layout properties.`);
      }
      return property === 'visibility' ? 'visible' : undefined;
    }),
    isSourceLoaded: jest.fn(() => true),
    getZoom: jest.fn(() => 12.333),
    addImage: jest.fn(),
    loadImage: jest.fn(),
    removeImage: jest.fn(),
    easeTo: jest.fn(),
    flyTo: jest.fn(),
    hasImage: jest.fn(),
    getSource: jest.fn().mockReturnValue({ setData: jest.fn() }),
    project: jest.fn(),
    queryRenderedFeatures: jest.fn(),
    setLayoutProperty: jest.fn(),
    setPaintProperty: jest.fn(),
    setTerrain: jest.fn(),
    fitBounds: jest.fn(),
    setZoom: jest.fn(),
    getStyle: jest.fn(),
    setMaxZoom: jest.fn(),
    setMinZoom: jest.fn(),
    ...override,
    __test__: {
      fireHandlers: (handlerName, ...rest) => {
        const layerId = isString(rest[0]) ? rest[0] : '';
        const eventObj = layerId ? rest[1] : rest[0];

        const eventId = `${handlerName}-${layerId}`;

        boundEvents.forEach((boundEvent) => {
          const matchesId = !layerId ? boundEvent.id.startsWith(eventId) : boundEvent.id === eventId;
          if (matchesId) {
            boundEvent.callback(createMockMapInteractionEvent(eventObj));
          }
        });
      },
    }
  };

  return mockMap;
};

export const createMockInteractionEvent = (data) => ({
  preventDefault: jest.fn(),
  stopPropagation: jest.fn(),
  ...data,
});

export const createMockMapInteractionEvent = (data) => ({
  preventDefault: jest.fn(),
  originalEvent: createMockInteractionEvent(),
  ...data,
});

export const MAP_ANIMATION_DURATION_MS = 50;
export const MAP_CANVAS_SIZE = { height: 600, width: 800 };

const ZERO_PADDING = { bottom: 0, left: 0, right: 0, top: 0 };

// With 512-pixel tiles, and no Mercator stretch towards the poles.
const calcDegreesPerPixel = (zoom) => 360 / (512 * 2 ** zoom);

const calcZoomForBounds = ([[west, south], [east, north]], padding) => Math.log2(360 / (512 * Math.max(
  (east - west) / (MAP_CANVAS_SIZE.width - padding.left - padding.right),
  (north - south) / (MAP_CANVAS_SIZE.height - padding.top - padding.bottom),
  1e-9
)));

// From the middle of the canvas to the middle of the area its padding leaves.
const calcPaddingOffset = (padding, zoom) => [
  ((padding.left - padding.right) / 2) * calcDegreesPerPixel(zoom),
  ((padding.bottom - padding.top) / 2) * calcDegreesPerPixel(zoom),
];

// Moves as Mapbox does: padding shifts getCenter, and an animation passes a
// middle camera before its moveend, where stop ends it.
export const createAnimatedMapMock = ({
  bearing = 0,
  center = [0, 0],
  padding = ZERO_PADDING,
  pitch = 0,
  zoom = 10,
} = {}) => {
  const initialOffset = calcPaddingOffset(padding, zoom);

  let animationTimeoutId = null;
  let mapPadding = { ...padding };
  let view = { bearing, center: [center[0] - initialOffset[0], center[1] - initialOffset[1]], pitch, zoom };

  const map = createMapMock();

  const endMove = () => map.__test__.fireHandlers('moveend');

  const readCenter = () => {
    const offset = calcPaddingOffset(mapPadding, view.zoom);

    return [view.center[0] + offset[0], view.center[1] + offset[1]];
  };

  const calcTarget = (options, targetCenter, targetZoom) => {
    const movePadding = { ...ZERO_PADDING, ...(options.padding ?? mapPadding) };
    const offset = calcPaddingOffset(movePadding, targetZoom);

    return {
      padding: options.retainPadding === false ? mapPadding : movePadding,
      view: {
        bearing: options.bearing ?? view.bearing,
        center: [targetCenter[0] - offset[0], targetCenter[1] - offset[1]],
        pitch: options.pitch ?? view.pitch,
        zoom: targetZoom,
      },
    };
  };

  const toCenter = (lngLat) => Array.isArray(lngLat) ? lngLat : [lngLat.lng, lngLat.lat];

  const calcTargetForOptions = (options) => calcTarget(
    options,
    options.center ? toCenter(options.center) : readCenter(),
    options.zoom ?? view.zoom
  );

  const calcCameraForBounds = (bounds, options = {}) => ({
    center: [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2],
    zoom: Math.min(
      options.maxZoom ?? 22,
      calcZoomForBounds(bounds, { ...ZERO_PADDING, ...(options.padding ?? mapPadding) })
    ),
  });

  const animateTo = (target) => {
    map.stop();

    const startView = view;
    view = {
      bearing: (startView.bearing + target.view.bearing) / 2,
      center: [(startView.center[0] + target.view.center[0]) / 2, (startView.center[1] + target.view.center[1]) / 2],
      pitch: (startView.pitch + target.view.pitch) / 2,
      zoom: (startView.zoom + target.view.zoom) / 2,
    };
    animationTimeoutId = setTimeout(() => {
      animationTimeoutId = null;
      view = target.view;
      mapPadding = target.padding;
      endMove();
    }, MAP_ANIMATION_DURATION_MS);
  };

  Object.assign(map, {
    cameraForBounds: jest.fn(calcCameraForBounds),
    easeTo: jest.fn((options) => animateTo(calcTargetForOptions(options))),
    fitBounds: jest.fn((bounds, options = {}) => {
      const camera = calcCameraForBounds(bounds, options);

      animateTo(calcTarget(options, camera.center, camera.zoom));
    }),
    flyTo: jest.fn((options) => animateTo(calcTargetForOptions(options))),
    getBearing: jest.fn(() => view.bearing),
    getCanvas: jest.fn(() => ({ clientHeight: MAP_CANVAS_SIZE.height, clientWidth: MAP_CANVAS_SIZE.width })),
    getCenter: jest.fn(() => ({ lat: readCenter()[1], lng: readCenter()[0] })),
    getContainer: jest.fn(() => ({ getBoundingClientRect: () => ({ ...MAP_CANVAS_SIZE }) })),
    getPadding: jest.fn(() => mapPadding),
    getPitch: jest.fn(() => view.pitch),
    getZoom: jest.fn(() => view.zoom),
    isMoving: jest.fn(() => animationTimeoutId !== null),
    jumpTo: jest.fn((options) => {
      map.stop();

      const target = calcTargetForOptions(options);
      view = target.view;
      mapPadding = target.padding;
      endMove();
    }),
    project: jest.fn((lngLat) => ({
      x: MAP_CANVAS_SIZE.width / 2 + (toCenter(lngLat)[0] - view.center[0]) / calcDegreesPerPixel(view.zoom),
      y: MAP_CANVAS_SIZE.height / 2 - (toCenter(lngLat)[1] - view.center[1]) / calcDegreesPerPixel(view.zoom),
    })),
    stop: jest.fn(() => {
      if (animationTimeoutId !== null) {
        clearTimeout(animationTimeoutId);
        animationTimeoutId = null;
        endMove();
      }
    }),
    unproject: jest.fn(([x, y]) => ({
      lat: view.center[1] - (y - MAP_CANVAS_SIZE.height / 2) * calcDegreesPerPixel(view.zoom),
      lng: view.center[0] + (x - MAP_CANVAS_SIZE.width / 2) * calcDegreesPerPixel(view.zoom),
    })),
  });

  return map;
};
