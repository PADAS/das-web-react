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

const calcZoomForBounds = ([[west, south], [east, north]]) => Math.log2(360 / Math.max(east - west, north - south, 1e-6));

// A map whose camera moves as Mapbox's does: jumpTo ends at once, easeTo,
// flyTo and fitBounds animate before their moveend, and stop ends an
// animation where it is.
export const createAnimatedMapMock = ({ center = [0, 0], zoom = 10 } = {}) => {
  let animationTimeoutId = null;
  let camera = { center, zoom };

  const map = createMapMock();

  const endMove = () => map.__test__.fireHandlers('moveend');

  const animateTo = (nextCamera) => {
    map.stop();
    animationTimeoutId = setTimeout(() => {
      animationTimeoutId = null;
      camera = nextCamera;
      endMove();
    }, MAP_ANIMATION_DURATION_MS);
  };

  const toCenter = (lngLat) => Array.isArray(lngLat) ? lngLat : [lngLat.lng, lngLat.lat];

  const calcCameraForBounds = (bounds, options = {}) => ({
    center: [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2],
    zoom: Math.min(options.maxZoom ?? 22, calcZoomForBounds(bounds)),
  });

  Object.assign(map, {
    cameraForBounds: jest.fn(calcCameraForBounds),
    easeTo: jest.fn((options) => animateTo({ center: toCenter(options.center ?? camera.center), zoom: options.zoom ?? camera.zoom })),
    fitBounds: jest.fn((bounds, options) => animateTo(calcCameraForBounds(bounds, options))),
    flyTo: jest.fn((options) => animateTo({ center: toCenter(options.center ?? camera.center), zoom: options.zoom ?? camera.zoom })),
    getCanvas: jest.fn(() => ({ clientHeight: 600, clientWidth: 800 })),
    getCenter: jest.fn(() => ({ lat: camera.center[1], lng: camera.center[0] })),
    getContainer: jest.fn(() => ({ getBoundingClientRect: () => ({ height: 600, width: 800 }) })),
    getZoom: jest.fn(() => camera.zoom),
    isMoving: jest.fn(() => animationTimeoutId !== null),
    jumpTo: jest.fn((options) => {
      map.stop();
      camera = { center: toCenter(options.center ?? camera.center), zoom: options.zoom ?? camera.zoom };
      endMove();
    }),
    stop: jest.fn(() => {
      if (animationTimeoutId !== null) {
        clearTimeout(animationTimeoutId);
        animationTimeoutId = null;
        endMove();
      }
    }),
    unproject: jest.fn(() => ({ lat: camera.center[1], lng: camera.center[0] })),
  });

  return map;
};
