import { memo, useCallback, useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { useLocation } from 'react-router';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import mapLabel from '../common/images/icons/symbol-label-outline.png';

import {
  BREAKPOINTS,
  MAPBOX_STYLE_LAYER_SOURCE_TYPES,
  MAX_ZOOM,
  MIN_ZOOM,
  REACT_APP_BASE_MAP_STYLES,
  REACT_APP_MAPBOX_TOKEN,
  API_URL,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../constants';
import { calcSidebarPaddingLeft } from '../utils/map';
import { MapContext } from '../MapContext';
import { selectOtusTabWidth } from '../selectors/otus';
import { useMatchMedia } from '../hooks';

import Attribution from './Attribution';
import BaseLayerRenderer from '../BaseLayerRenderer';
import MapTerrain from '../MapTerrain';
import SkyLayer from '../SkyLayer';

import 'mapbox-gl/dist/mapbox-gl.css';
import '../Map/Map.scss';

mapboxgl.accessToken = REACT_APP_MAPBOX_TOKEN;

const getStartingMapPositionValues = (mapPosition) => mapPosition?.center && mapPosition.zoom
  ? { bearing: mapPosition.bearing, center: mapPosition.center, pitch: mapPosition.pitch, zoom: mapPosition.zoom }
  : {};

const EarthRangerMap = ({
  children,
  controls,
  inert = false,
  isLocked = false,
  onMapLoaded,
  ...otherProps
}) => {
  const location = useLocation();
  const { t } = useTranslation('map-controls', { keyPrefix: 'earthRangerMap' });

  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);

  const currentBaseLayer = useSelector(state => state.view.currentBaseLayer);
  const isNavigationMenuExpanded = useSelector((state) => state.view.sideBar.isNavigationMenuExpanded);
  const mapPosition = useSelector(state => state.data.mapPosition);
  const otusTabWidth = useSelector(selectOtusTabWidth);
  const token = useSelector(state => state.data.token);

  const baseStyleRef = useRef(REACT_APP_BASE_MAP_STYLES);
  const logoControlContainerRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const zoomControlContainerRef = useRef(null);

  const [mapLoaded, setMapLoaded] = useState(false);
  const [zoomControl] = useState(() => new mapboxgl.NavigationControl({ showCompass: false }));

  // The sidebar covers the map's left edge, and so does its rail on its own.
  const sidebarOffsetPixels = calcSidebarPaddingLeft({
    isMediumLayoutOrLarger,
    isNavigationMenuExpanded,
    otusTabWidth,
    pathname: location.pathname,
  }) ?? (isMediumLayoutOrLarger ? VERTICAL_NAV_RAIL_WIDTH_PIXELS : 0);

  const onLoad = useCallback(({ target: map }) => {
    map.loadImage(mapLabel, (_err, img) => {
      map.addImage('name-label-78-sdf', img, { sdf: true });

      map.addControl(new mapboxgl.ScaleControl({ maxWidth: 80 }), 'bottom-right');
    });

    onMapLoaded && onMapLoaded(map);

    setMapLoaded(true);
  }, [onMapLoaded]);

  /* Keep latest access token in a ref so transformRequest always sees it without
   needing to recreate the map instance when the token changes. */
  const tokenRef = useRef();
  // Using this ref during render is intended.
  // eslint-disable-next-line react-hooks/refs
  tokenRef.current = token?.access_token;

  /* Ensures Authorization header is added to any spatial features tile requests. 
   This survives style changes that would otherwise drop per-source transformRequest handlers. */
  const transformRequest = useCallback((url, resourceType) => {
    if (
      resourceType === 'Tile'
      && tokenRef.current
      && url.startsWith(API_URL)
    ) {
      return {
        url,
        headers: { Authorization: `Bearer ${tokenRef.current}` }
      };
    }
    return { url };
  }, []);

  useEffect(() => {
    if (!mapRef.current) {
      mapRef.current = new mapboxgl.Map({
        container: mapContainerRef.current,
        locale: {
          'Map.Title': t('mapTitle'),
          'NavigationControl.ResetBearing': t('navigationResetBearing'),
          'NavigationControl.ZoomIn': t('navigationZoomIn'),
          'NavigationControl.ZoomOut': t('navigationZoomOut'),
        },
        logoPosition: 'bottom-left',
        maxZoom: MAX_ZOOM,
        minZoom: MIN_ZOOM,
        style: REACT_APP_BASE_MAP_STYLES,
        transformRequest,
        ...getStartingMapPositionValues(mapPosition),
      });

      mapRef.current.on('load', onLoad);
    }
  }, [mapPosition, onLoad, t, transformRequest]);

  useEffect(() => {
    if (mapRef.current
      && currentBaseLayer
      && MAPBOX_STYLE_LAYER_SOURCE_TYPES.includes(currentBaseLayer.attributes.type)) {
      const value = currentBaseLayer.attributes.styleUrl || currentBaseLayer.attributes.url;

      if (value !== baseStyleRef.current) {
        mapRef.current.setStyle(currentBaseLayer.attributes.styleUrl || currentBaseLayer.attributes.url);
        baseStyleRef.current = value;
      }
    }
  }, [currentBaseLayer]);

  // Hosted here, not by Mapbox, so focus reaches it last, zoom out first.
  useEffect(() => {
    if (mapLoaded) {
      const zoomControlElement = zoomControl.onAdd(mapRef.current);
      zoomControlElement.prepend(zoomControlElement.querySelector('.mapboxgl-ctrl-zoom-out'));
      zoomControlContainerRef.current.append(zoomControlElement);

      return () => zoomControl.onRemove();
    }
  }, [mapLoaded, zoomControl]);

  // Moved out of Mapbox's corner, so focus reaches it after the map's overlays.
  useEffect(() => {
    const logoControlElement = mapContainerRef.current.querySelector('.mapboxgl-ctrl-logo')?.parentElement;

    if (mapLoaded && logoControlElement) {
      logoControlContainerRef.current.append(logoControlElement);
    }
  }, [mapLoaded]);

  // Using this ref during render is intended.
  // eslint-disable-next-line react-hooks/refs
  return <MapContext.Provider value={mapRef.current}>
    <div
      className="map-wrapper"
      inert={inert}
      style={{ '--sidebar-offset': `${sidebarOffsetPixels}px`, height: '100%' }}
    >
      <div ref={mapContainerRef} {...otherProps} />

      {mapLoaded && <>
        {/* Using this ref during render is intended. */}
        {/* eslint-disable-next-line react-hooks/refs */}
        <MapTerrain map={mapRef.current} />

        {/* Using this ref during render is intended. */}
        {/* eslint-disable-next-line react-hooks/refs */}
        <SkyLayer map={mapRef.current} />

        {children}

        <div className='map-logo-control' ref={logoControlContainerRef} />

        <div className='map-controls-container'>{controls}</div>

        <div className='map-zoom-control' inert={isLocked} ref={zoomControlContainerRef} />

        <Attribution currentBaseLayer={currentBaseLayer} className='mapboxgl-ctrl mapboxgl-ctrl-attrib er-map' />

        <BaseLayerRenderer />
      </>}
    </div>
  </MapContext.Provider>;
};

export default memo(EarthRangerMap);
