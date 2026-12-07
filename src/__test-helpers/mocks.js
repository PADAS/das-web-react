import isString from 'lodash/isString';

const mapControls = ['boxZoom', 'scrollZoom', 'dragPan', 'dragRotate', 'touchZoomRotate', 'touchZoomRotate', 'doubleClickZoom', 'keyboard'];

const getTargetLayerIds = (target) => {
  if (isString(target)) return [target];
  return Array.isArray(target) ? target : [];
};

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
      const layerIds = getTargetLayerIds(rest[0]);
      const callback = layerIds.length ? rest[1] : rest[0];

      boundEvents.push({ callback, layerIds, name });
    }),
    once: jest.fn(),
    off: jest.fn((name, ...rest) => {
      const layerIds = getTargetLayerIds(rest[0]);
      const callback = layerIds.length ? rest[1] : rest[0];

      boundEvents = boundEvents.filter((boundEvent) => boundEvent.name !== name
        || boundEvent.callback !== callback
        || boundEvent.layerIds.join() !== layerIds.join());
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

        boundEvents.forEach((boundEvent) => {
          if (boundEvent.name === handlerName && (!layerId || boundEvent.layerIds.includes(layerId))) {
            boundEvent.callback(createMockMapInteractionEvent(eventObj));
          }
        });
      },
      fireMapEvent: (handlerName, hitLayerIds, eventObj) => {
        boundEvents.forEach((boundEvent) => {
          const isHit = !boundEvent.layerIds.length
            || boundEvent.layerIds.some((layerId) => hitLayerIds.includes(layerId));

          if (boundEvent.name === handlerName && isHit) {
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