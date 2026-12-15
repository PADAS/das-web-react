import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import uniq from 'lodash/uniq';
import xor from 'lodash/xor';
import debounce from 'lodash/debounce';
import { differenceInCalendarDays } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { cancelMapSubjectsFetch, clearSubjectData, fetchMapSubjects } from '../ducks/subjects';
import { clearEventData, fetchMapEvents, cancelMapEventsFetch } from '../ducks/events';
import { fetchBaseLayers } from '../ducks/layers';
import { setMapPosition } from '../ducks/map-position';
import { TRACK_LENGTH_ORIGINS, setTrackLength } from '../ducks/tracks';
import { showPopup as showPopupActionCreator, hidePopup as hidePopupActionCreator } from '../ducks/popup';
import { setAnalyzerFeatureActiveStateForIDs } from '../utils/analyzers';
import { getPatrolsForLeaderId } from '../utils/patrols';
import { calcEventFilterForRequest } from '../utils/event-filter';
import { calcPatrolFilterForRequest } from '../utils/patrol-filter';
import { fetchTracksIfNecessary } from '../utils/tracks';
import { canShowTrackForSubject, subjectIsStatic } from '../utils/subjects';
import { withMultiLayerHandlerAwareness, queryMultiLayerClickFeatures } from '../utils/map-handlers';
import { getMapSubjectFeatureCollectionWithVirtualPositioning } from '../selectors/subjects';
import { selectOtusTabWidth } from '../selectors/otus';
import { selectTrackSettings } from '../selectors/tracks';
import { EVENT_FILTER_CATEGORY, MAP_INTERACTION_CATEGORY, TrackerContext, trackEventFactory } from '../utils/analytics';
import { findAnalyzerIdByChildFeatureId, getAnalyzerFeaturesAtPoint } from '../utils/analyzers';
import { getCurrentTabFromURL } from '../utils/navigation';
import { analyzerFeatures as analyzerFeaturesSelector, getAnalyzerFeatureCollectionsByType } from '../selectors';
import {
  MAP_LOCATION_SELECTION_MODES,
  setReportHeatmapVisibility,
  updateHeatmapSubjects,
  updateTrackState
} from '../ducks/map-ui';
import { MapContext } from '../MapContext';
import { updatePatrolTrackState } from '../ducks/patrols';
import useCrsBoundingBoxLayer from './layers/useCrsBoundingBoxLayer';
import { useMapEventBinding, useMatchMedia, usePreviewFeature } from '../hooks';
import useNavigate from '../hooks/useNavigate';

import {
  BREAKPOINTS,
  LAYER_IDS,
  PREVIEW_FEATURES,
  SYSTEM_CONFIG_FLAGS,
  TAB_KEYS,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../constants';

import DelayedUnmount from '../DelayedUnmount';
import EarthRangerMap from '../EarthRangerMap';
import EventsLayer from '../EventsLayer';
import EventsTileLayers from '../EventsTileLayers';
import GearLayer from '../GearLayer';
import SubjectsLayer from '../SubjectsLayer';
import StaticSensorsLayer from '../StaticSensorsLayer';
import TracksLayer from '../TracksLayer';
import PatrolStartStopLayer from '../PatrolStartStopLayer';
import AnalyzerLayer from '../AnalyzersLayer';
import PopupLayer from '../PopupLayer';
import SubjectHeatLayer from '../SubjectHeatLayer';
import UserCurrentLocationLayer from '../UserCurrentLocationLayer';
import SubjectHeatmapLegend from '../SubjectHeatmapLegend';
import SubjectTrackLegend from '../SubjectTrackLegend';
import PatrolTrackLegend from '../PatrolTrackLegend';
import EventFilter from '../EventFilter';
import TileEventFeaturesProvider from '../TileEventFeaturesProvider';
import TimeSlider from '../TimeSlider';
import TimeSliderMapControl from '../TimeSliderMapControl';
import ReportsHeatLayer from '../ReportsHeatLayer';
import ReportsHeatmapLegend from '../ReportsHeatmapLegend';
import MessageBadgeLayer from '../MessageBadgeLayer';
import MapImagesLayer from '../MapImagesLayer';
import SleepDetector from '../SleepDetector';
import ClustersLayer from '../ClustersLayer';
import SpatialFeaturesLayer, {
  LINES_HIT_LAYER_ID,
  POLYGONS_OUTLINE_HIT_LAYER_ID,
  SYMBOLS_LAYER_ID,
} from '../SpatialFeaturesLayer';


import AddItemButton from '../AddItemButton';
import MapRulerControl from '../MapRulerControl';
import MapPrintControl from '../MapPrintControl';
import MapMarkerDropper from '../MapMarkerDropper';
import MapBaseLayerControl from '../MapBaseLayerControl';
import MapCompassControl from '../MapCompassControl';
import PatrolTracks from '../PatrolTracks';
import CursorGpsDisplay from '../CursorGpsDisplay';
import RightClickMarkerDropper from '../RightClickMarkerDropper';
import ReportGeometryDrawer from '../ReportGeometryDrawer';
import MapLocationSelectionOverview from '../MapLocationSelectionOverview';
import KeyboardHint from './KeyboardHint';

import './Map.scss';
import { addMapImage, calcSidebarPaddingLeft } from '../utils/map';
import { parseImgIdForMapImages } from '../utils/img';
import { attachEventIconsToMap } from '../utils/eventMapIcons';

const eventFilterTracker = trackEventFactory(EVENT_FILTER_CATEGORY);
const mapInteractionTracker = trackEventFactory(MAP_INTERACTION_CATEGORY);

const CLUSTER_APPROX_WIDTH = 40;
const CLUSTER_APPROX_HEIGHT = 25;

const LINE_AND_POLYGON_GEOMETRY_TYPES = ['LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'];
const POINT_GEOMETRY_TYPES = ['MultiPoint', 'Point'];

export const MAP_DATA_FETCH_DEBOUNCE_MS = 100;
/* Showing history makes the subjects query scan observations instead of reading cached
   locations, so map interaction is coalesced harder while the time slider is scrubbed. */
export const TIME_SLIDER_HISTORY_MAP_DATA_FETCH_DEBOUNCE_MS = 400;

const { SUBJECT_SYMBOLS } = LAYER_IDS;

const MAP_SUPPORTED_TEXT_FIELD_LANGUAGES = ['ar', 'en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ha', 'ko', 'vi'];

const replaceLayoutTextFieldLanguage = (textField, language) => {
  if (!Array.isArray(textField) || textField.length === 0) {
    return textField;
  }

  if (textField[0] === 'get' && textField[1].startsWith('name_')) {
    return ['get', `name_${language}`];
  }

  return textField.map((textField) => replaceLayoutTextFieldLanguage(textField, language));
};

const Map = ({ children, inert = false, onMapLoad, socket }) => {
  const dispatch = useDispatch();
  const { i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const eventVectorTilesEnabled = usePreviewFeature(PREVIEW_FEATURES.EVENTS_VECTOR_TILES);
  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);

  useCrsBoundingBoxLayer();

  const map = useContext(MapContext);

  const analyzerFeatures = useSelector(analyzerFeaturesSelector);
  const analyzersEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS]);
  const analyzersFeatureCollection = useSelector(getAnalyzerFeatureCollectionsByType);
  const bounceEventIDs = useSelector(state => state.view.bounceEventIDs);
  const heatmapSubjectIDs = useSelector(state => state.view.heatmapSubjectIDs);
  const hiddenAnalyzerIDs = useSelector(state => state.data.mapLayerFilter.hiddenAnalyzerIDs);
  const hiddenFeatureIDs = useSelector(state => state.data.mapLayerFilter.hiddenFeatureIDs);
  const isNavigationMenuExpanded = useSelector((state) => state.view.sideBar.isNavigationMenuExpanded);
  const eventFilter = useSelector(state => state.data.eventFilter);
  const eventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const hasGear = useSelector((state) => state.data.gear.hasGear);
  const mapImages = useSelector(state => state.view.mapImages);
  const mapIsLocked = useSelector(state => state.view.mapIsLocked);
  const mapLocationSelection = useSelector(state => state.view.mapLocationSelection);
  const maps = useSelector(state => state.data.maps);
  const mapSubjectFeatureCollection = useSelector(getMapSubjectFeatureCollectionWithVirtualPositioning);
  const patrolFilter = useSelector(state => state.data.patrolFilter);
  const otusTabWidth = useSelector(selectOtusTabWidth);
  const patrolTrackState = useSelector(state => state.view.patrolTrackState);
  const popup = useSelector(state => state.view.popup);
  const showReportHeatmap = useSelector(state => state.view.showReportHeatmap);
  const showTrackTimepoints = useSelector(state => state.view.showTrackTimepoints);
  const spatialFeaturesEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]);
  const subjectTrackState = useSelector(state => state.view.subjectTrackState);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);
  const timeSliderState = useSelector(state => state.view.timeSliderState);
  const trackLength = useSelector((state) => selectTrackSettings(state).length);
  const trackLengthOrigin = useSelector((state) => selectTrackSettings(state).origin);

  const messageableMapSubjects = mapSubjectFeatureCollection.features.filter(({ properties }) => !!properties?.messaging?.length);

  const currentTab = getCurrentTabFromURL(location.pathname);

  // The sidebar covers the map's left edge, and so does its rail on its own.
  const sidebarOffsetPixels = calcSidebarPaddingLeft({
    isMediumLayoutOrLarger,
    isNavigationMenuExpanded,
    otusTabWidth,
    pathname: location.pathname,
  }) ?? (isMediumLayoutOrLarger ? VERTICAL_NAV_RAIL_WIDTH_PIXELS : 0);

  const showPopup = useCallback((...args) => dispatch(
    showPopupActionCreator(...args)
  ), [dispatch]);

  const hidePopup = useCallback((popupId) => dispatch(
    hidePopupActionCreator(popupId)
  ), [dispatch]);

  const timeSliderActive = timeSliderState.active;

  const hasScrubbedIntoPast = !!timeSliderState.hasScrubbedIntoPast;

  const isDrawingEventGeometry = mapLocationSelection.isPickingLocation
    && mapLocationSelection.mode === MAP_LOCATION_SELECTION_MODES.EVENT_GEOMETRY;

  const isSelectingEventLocation = mapLocationSelection.isPickingLocation
    && mapLocationSelection.event
    && !isDrawingEventGeometry;

  const [currentAnalyzerIds, setCurrentAnalyzerIds] = useState([]);

  const {
    analyzerWarningLines,
    analyzerCriticalLines,
    analyzerWarningPolys,
    analyzerCriticalPolys,
    layerGroups,
  } = analyzersFeatureCollection;

  const subjectHeatmapAvailable = !!heatmapSubjectIDs.length;
  const subjectTracksVisible = !!subjectTrackState.pinned.length || !!subjectTrackState.visible.length;
  const patrolTracksVisible = !!patrolTrackState.pinned.length || !!patrolTrackState.visible.length;

  const onReportMarkerDrop = useCallback((location) => {
    const coordinates = [location.lng, location.lat];
    showPopup('dropped-marker', { location, coordinates });
  }, [showPopup]);

  const cancelMapDataRequests = useCallback(() => {
    cancelMapSubjectsFetch();
    cancelMapEventsFetch();
  }, []);

  const mapEventsFetch = useCallback(() => {
    if (eventVectorTilesEnabled) {
      // Vector tiles supply the map events.
      return Promise.resolve();
    }
    return dispatch(fetchMapEvents(map))
      .catch((e) => console.warn('error fetching map events', e));
  }
  , [eventVectorTilesEnabled, dispatch, map]);

  const fetchMapSubjectTracksForTimeslider = useCallback((subjects) => {
    return fetchTracksIfNecessary(subjects
      .filter((subject) => canShowTrackForSubject(subject) && !subjectIsStatic(subject))
      .filter(({ last_position_date }) =>
        (new Date(last_position_date) - new Date(eventFilter.filter.date_range.lower) >= 0))
      .map(({ id }) => id));
  }, [eventFilter.filter.date_range.lower]);


  const fetchMapSubjectsFromTimeslider = useCallback(() => {
    const args = [map];

    if (timeSliderActive) {
      const { lower: updated_since, upper: updated_until } = eventFilter.filter.date_range;

      args.push({ updated_since, updated_until });
    }

    return dispatch(fetchMapSubjects(...args))
      .then((latestMapSubjects) => timeSliderActive
        ? fetchMapSubjectTracksForTimeslider(latestMapSubjects)
        : Promise.resolve(latestMapSubjects))
      .catch(() => { });
  },
  [
    dispatch,
    eventFilter.filter.date_range,
    fetchMapSubjectTracksForTimeslider,
    map,
    timeSliderActive,
  ]);

  const debouncedFetchEventsAndSubjects = useMemo(() =>
    debounce(() =>
      Promise.all(
        [mapEventsFetch(), fetchMapSubjectsFromTimeslider()]
      )
        .catch((e) =>
          console.warn('error loading map data', e)
        ),
    hasScrubbedIntoPast ? TIME_SLIDER_HISTORY_MAP_DATA_FETCH_DEBOUNCE_MS : MAP_DATA_FETCH_DEBOUNCE_MS)
  , [hasScrubbedIntoPast, mapEventsFetch, fetchMapSubjectsFromTimeslider]);

  const fetchMapData = useCallback(() => {
    cancelMapDataRequests();

    return debouncedFetchEventsAndSubjects();
  }, [debouncedFetchEventsAndSubjects, cancelMapDataRequests]);


  const saveMapPosition = useCallback(() => {
    if (map) {
      const bearing = map.getBearing();
      const center = map.getCenter();
      const pitch = map.getPitch();

      const zoom = parseFloat(map.getZoom().toFixed(2));
      dispatch(
        setMapPosition({ bearing, center, pitch, zoom })
      );
    }
  }, [dispatch, map]);

  const onMapZoom = debounce(() => {
    if (popup?.type === 'multi-layer-select') {
      hidePopup(popup.id);
    }
  }, 100);

  const withLocationPickerState = useCallback((func) => (...args) => {
    if (!mapLocationSelection.isPickingLocation) {
      return func(...args);
    }
  }, [mapLocationSelection.isPickingLocation]);

  const onSelectGear = withLocationPickerState(
    ({ coordinates: coordinatesOverride, event, layer }) => {
      const { geometry, properties } = layer;
      const coordinates = coordinatesOverride ?? (
        geometry.type === 'Point'
          ? geometry.coordinates
          : [event.lngLat.lng, event.lngLat.lat]
      );

      // Defer opening the popup so the map finishes processing the click event first.
      window.setTimeout(() => showPopup('gear', { geometry, properties, coordinates }), 0);

      mapInteractionTracker.track('Click Map Gear', `Gear:${properties.id}`);
    }
  );

  const onSelectSubject = withLocationPickerState(
    async ({ layer }) => {
      const { geometry, properties } = layer;
      const { id, tracks_available } = properties;

      window.setTimeout(() => showPopup('subject', { geometry, properties, coordinates: geometry.coordinates }));

      await tracks_available ? fetchTracksIfNecessary([id]) : new Promise(resolve => resolve());

      if (tracks_available) {
        dispatch(
          updateTrackState({ visible: [...subjectTrackState.visible, id] })
        );
      }

      mapInteractionTracker.track('Click Map Subject Icon', `Subject Type:${properties.subject_type}`);
    }
  );


  const onSelectEvent = withLocationPickerState(
    ({ layer: { properties: event } }) => {
      setTimeout(() => {
        mapInteractionTracker.track('Click Map Event', `Event Type:${event.event_type}`);

        navigate(`/${TAB_KEYS.EVENTS}/${event.id}`);
      }, 50);
    }
  );

  const handleMultiFeaturesAtSameLocationClick = useCallback((event, layers) => {
    showPopup('multi-layer-select', {
      layers,
      coordinates: [event.lngLat.lng, event.lngLat.lat],
      onSelectEvent: onSelectEvent,
      onSelectGear: onSelectGear,
      onSelectSubject: onSelectSubject,
    });
  }, [onSelectEvent, onSelectGear, onSelectSubject, showPopup]);

  const hideUnpinnedTrackLayers = useCallback((map, event) => {
    const { visible } = subjectTrackState;
    const { visible: visiblePatrolIds } = patrolTrackState;

    if (visible.length || visiblePatrolIds.length) {
      const clickedLayerIDs = map.queryRenderedFeatures(event.point)
        .filter(({ properties }) => !!properties && properties.id)
        .map(({ properties: { id } }) => id);

      if (visible.length) {
        dispatch(updateTrackState({ visible: visible.filter((id) => clickedLayerIDs.includes(id)) }));
      }

      if (visiblePatrolIds.length) {
        const matchingPatrolIds = clickedLayerIDs
          .flatMap((id) => getPatrolsForLeaderId(id))
          .map((patrol) => patrol.id);

        dispatch(updatePatrolTrackState({
          visible: visiblePatrolIds.filter((patrolId) => matchingPatrolIds.includes(patrolId)),
        }));
      }
    }
  }, [patrolTrackState, subjectTrackState, dispatch]);

  const setMap = useCallback((map) => {
    window.map = map;

    onMapLoad(map);
  }, [onMapLoad]);

  const onShowClusterSelectPopup = useCallback((layers, coordinates) => {
    showPopup('cluster-select', {
      layers,
      coordinates,
      onSelectEvent: onSelectEvent,
      onSelectGear: onSelectGear,
      onSelectSubject: onSelectSubject,
    });
  }, [onSelectEvent, onSelectGear, onSelectSubject, showPopup]);

  const onCurrentUserLocationClick = withLocationPickerState((location) => {
    showPopup('current-user-location', {
      location,
      coordinates: [location.coords.longitude, location.coords.latitude],
    });
    mapInteractionTracker.track('Click Current User Location Icon');
  });

  const onMessageBadgeClick = withLocationPickerState(({ layer }) => {
    const { geometry, properties } = layer;

    showPopup('subject-messages', { geometry, properties, coordinates: geometry.coordinates });
  });

  const onSubjectHeatmapClose = useCallback(() => {
    dispatch(
      updateHeatmapSubjects([])
    );
  }, [dispatch]);

  const onCloseReportHeatmap = useCallback(() => {
    dispatch(
      setReportHeatmapVisibility(false)
    );
  }, [dispatch]);

  const onTimepointClick = withLocationPickerState((layer) => {
    const { geometry, properties } = layer;
    showPopup('timepoint', { geometry, properties, coordinates: geometry.coordinates });
  });

  const onFeatureClick = useMemo(() => withLocationPickerState((feature, event) => {
    const isPointFeature = POINT_GEOMETRY_TYPES.includes(feature.geometry.type);

    if (isPointFeature || LINE_AND_POLYGON_GEOMETRY_TYPES.includes(feature.geometry.type)) {
      showPopup('feature-symbol', {
        coordinates: feature.geometry.type === 'Point'
          ? feature.geometry.coordinates
          : [event.lngLat.lng, event.lngLat.lat],
        geometryType: feature.geometry.type,
        properties: feature.properties,
      });

      if (isPointFeature) {
        mapInteractionTracker.track('Click Map Feature Symbol Icon', `Feature ID :${feature.properties.id}`);
      } else {
        mapInteractionTracker.track(
          'Click Map Feature Line or Border',
          `Feature ID :${feature.properties.id}, Geometry Type :${feature.geometry.type}`
        );
      }
    }
  }), [showPopup, withLocationPickerState]);

  // Only the React Compiler needs these dependencies to line up.
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const onAnalyzerGroupEnter = useCallback((e, groupIds) => {
    // if an analyzer popup is open, and the user selects a new analyzer, dismiss the current pop.
    if (xor(groupIds, currentAnalyzerIds).length !== 0) {
      if (popup?.type === 'analyzer-config') {
        hidePopup(popup.id);
      }
    }
    setAnalyzerFeatureActiveStateForIDs(map, currentAnalyzerIds, false);
    setCurrentAnalyzerIds(groupIds);
    setAnalyzerFeatureActiveStateForIDs(map, groupIds, true);
  }, [currentAnalyzerIds, hidePopup, map, popup?.id, popup?.type]);

  const onAnalyzerGroupExit = useCallback((e, groupIds) => {
    // shortcircuit when the analyzer popup is displayed
    if (popup?.type === 'analyzer-config') return;
    setAnalyzerFeatureActiveStateForIDs(map, groupIds, false);
  }, [map, popup?.type]);

  const onAnalyzerFeatureClick = withLocationPickerState(
    withMultiLayerHandlerAwareness(
      map,
      (e) => {
        const features = getAnalyzerFeaturesAtPoint(map, e.point);
        setAnalyzerFeatureActiveStateForIDs(map, currentAnalyzerIds, true);
        const properties = features[0].properties;
        const geometry = e.lngLat;
        const analyzerId = findAnalyzerIdByChildFeatureId(properties.id, analyzerFeatures);

        showPopup('analyzer-config', { geometry, properties, analyzerId, coordinates: geometry });
      })
  );

  const onSleepDetected = useCallback(() => {
    fetchMapData();
  }, [fetchMapData]);

  // Helper function to check if a feature should keep the popup open
  const doesFeatureOpenPopup = useCallback(
    (feature) => feature.layer.id.includes(LAYER_IDS.TRACK_TIMEPOINTS)
       || [LINES_HIT_LAYER_ID, POLYGONS_OUTLINE_HIT_LAYER_ID, SYMBOLS_LAYER_ID].includes(feature.layer.id)
       || feature.layer.id === LAYER_IDS.GEAR_LINE_HIT
       || feature.layer.id === LAYER_IDS.GEAR_POINT,
    []
  );

  const onMapClick = useMemo(() => withLocationPickerState((event) => {
    event.preventDefault();
    event.originalEvent.stopPropagation();

    // Query features once for performance
    const featuresAtPoint = map.queryRenderedFeatures(event.point);
    const clickedLayersOfInterest = queryMultiLayerClickFeatures(map, event);

    // Check for clusters
    const clusterApproxGeometry = [
      [event.point.x - CLUSTER_APPROX_WIDTH, event.point.y + CLUSTER_APPROX_HEIGHT],
      [event.point.x + CLUSTER_APPROX_WIDTH, event.point.y - CLUSTER_APPROX_HEIGHT]
    ];
    const hasClusters = map.queryRenderedFeatures(clusterApproxGeometry, {
      layers: [LAYER_IDS.CLUSTERS_LAYER_ID]
    }).length > 0;

    // Handle multiple features at the same location
    if (clickedLayersOfInterest.length > 1) {
      handleMultiFeaturesAtSameLocationClick(event, clickedLayersOfInterest);
      hideUnpinnedTrackLayers(map, event);
      return;
    }

    // Determine if we should hide the existing popup
    const shouldHidePopup = !hasClusters && !featuresAtPoint.some(doesFeatureOpenPopup);

    // Handle popup visibility
    if (popup) {
      // Deactivate analyzer features when dismissing an analyzer popup
      if (popup.type === 'analyzer-config') {
        setAnalyzerFeatureActiveStateForIDs(map, currentAnalyzerIds, false);
      }

      if (shouldHidePopup) {
        hidePopup(popup.id);
      }
    }

    hideUnpinnedTrackLayers(map, event);
  }), [
    currentAnalyzerIds,
    handleMultiFeaturesAtSameLocationClick,
    hidePopup,
    hideUnpinnedTrackLayers,
    doesFeatureOpenPopup,
    map,
    popup,
    withLocationPickerState,
  ]);

  useEffect(() => {
    return () => {
      dispatch(
        clearEventData()
      );
      dispatch(
        clearSubjectData()
      );
    };
  }, [dispatch]);

  const setTrackLengthToEventFilterLowerValue = useCallback(() => {
    dispatch(
      setTrackLength(differenceInCalendarDays(new Date(), eventFilter.filter.date_range.lower))
    );
  }, [dispatch, eventFilter.filter.date_range.lower]);

  const onTrackLengthChange = useCallback(() => {
    fetchTracksIfNecessary(uniq([...subjectTrackState.visible, ...subjectTrackState.pinned, ...heatmapSubjectIDs]));
  }, [heatmapSubjectIDs, subjectTrackState.pinned, subjectTrackState.visible]);

  useEffect(() => {
    dispatch(
      fetchBaseLayers()
    );
  }, [dispatch]);

  useEffect(() => {
    if (map) {
      mapEventsFetch();
    }
  }, [eventFilter, mapEventsFetch, map]);

  useEffect(() => {
    if (map) {
      socket.emit('event_filter', calcEventFilterForRequest({ format: 'object' }));
    }

  }, [eventFilter, map, socket]);

  useEffect(() => {
    if (trackLengthOrigin === TRACK_LENGTH_ORIGINS.EVENT_FILTER) {
      setTrackLengthToEventFilterLowerValue();
    }
  }, [trackLengthOrigin, setTrackLengthToEventFilterLowerValue]);

  useEffect(() => {
    if (map && socket) {
      socket.emit('patrol_filter', calcPatrolFilterForRequest({ format: 'object' }));
    }
  }, [map, patrolFilter, socket]);

  useEffect(() => {
    if (map) {
      onTrackLengthChange();
    }
  }, [map, onTrackLengthChange, trackLength]);

  useEffect(() => {
    if (map) {
      fetchMapData();
    }
    // hasScrubbedIntoPast decides the use_lkl parameter of the subjects query.
  }, [fetchMapData, hasScrubbedIntoPast, map, timeSliderState.active]);

  /* Changing the debounce interval builds a new debounced function, so the pending call on the
     outgoing one is dropped rather than fired alongside the refetch the change itself triggers. */
  useEffect(() => () => debouncedFetchEventsAndSubjects.cancel(), [debouncedFetchEventsAndSubjects]);

  useEffect(() => {
    if (!!map && heatmapSubjectIDs.length && showReportHeatmap) {
      onCloseReportHeatmap();
    }
  }, [map, heatmapSubjectIDs.length, showReportHeatmap, onCloseReportHeatmap]);

  useEffect(() => {
    if (map && !!timeSliderState.active && !!popup) {
      if (popup.type === 'subject') {
        const subjectMatch = mapSubjectFeatureCollection.features
          .find(item => item.properties.id === popup.data.properties.id);

        if (subjectMatch) {
          showPopup('subject', {
            geometry: subjectMatch.geometry,
            properties: subjectMatch.properties,
            coordinates: subjectMatch.geometry.coordinates,
          });
        }
      }
      if (popup.type === 'multi-layer-select') {
        hidePopup(popup.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, timeSliderState.virtualDate]);

  useEffect(() => {
    if (!!map && !!popup) {
      const { type } = popup;

      if (type === 'feature-symbol' && hiddenFeatureIDs.includes(popup.data.properties.id)) {
        hidePopup(popup.id);
      }
      if (type === 'analyzer-config' && hiddenAnalyzerIDs.includes(popup.data.analyzerId)) {
        hidePopup(popup.id);
      }
    }
  }, [hiddenAnalyzerIDs, hiddenFeatureIDs, hidePopup, map, popup]);

  useEffect(() => {
    if (map) {
      // If i18n language change, here we update the map layer layouts to set the translated text fields recursively
      let newLanguage = i18n.language.split('-')[0];
      if (!MAP_SUPPORTED_TEXT_FIELD_LANGUAGES.includes(newLanguage)) {
        newLanguage = 'en';
      }

      map.getStyle().layers
        .filter((layer) => layer.type === 'symbol'
          && Array.isArray(layer.layout?.['text-field'])
          && layer.layout?.['text-field'].length)
        .forEach((layer) => map.setLayoutProperty(
          layer.id,
          'text-field',
          replaceLayoutTextFieldLanguage(layer.layout['text-field'], newLanguage)));
    }
  }, [i18n.language, map]);

  useEffect(() => {
    if (map) {
      // An id with no path segment belongs to a registry that loads its own
      // images: event icons (utils/eventMapIcons) or the style's own sprites.
      const handleMapStyleImageMissing = async ({ id }) => {
        const missingImage = id.includes('/') && parseImgIdForMapImages(id);

        if (missingImage) {
          try {
            const { img } = await addMapImage({ ...missingImage, id });

            // addMapImage only files the image in the store, and the store
            // ignores one it already holds: a new style needs it put back here.
            if (!map.hasImage(id)) {
              map.addImage(id, img);
            }
          } catch (error) {
            console.warn('Error adding map image:', { error, id });
          }
        }
      };

      map.on('styleimagemissing', handleMapStyleImageMissing);

      return () => {
        map.off('styleimagemissing', handleMapStyleImageMissing);
      };
    }
  }, [map]);

  useEffect(() => {
    if (map) {
      return attachEventIconsToMap(map);
    }
  }, [map]);

  useMapEventBinding('movestart', cancelMapDataRequests);
  useMapEventBinding('moveend', fetchMapData);
  useMapEventBinding('moveend', debounce(saveMapPosition));
  useMapEventBinding('zoom', onMapZoom);
  useMapEventBinding('click', onMapClick);

  if (!maps.length) return null;

  return <EarthRangerMap
    className={`main-map mapboxgl-map ${timeSliderActive ? 'timeslider-active' : ''}`}
    controls={<>
      <AddItemButton
        analyticsMetadata={{ category: MAP_INTERACTION_CATEGORY, location: 'map controls' }}
        className="general-add-button"
        showLabel={false} variant="secondary"
      />
      <MapBaseLayerControl />
      <MapMarkerDropper onMarkerDropped={onReportMarkerDrop} />
      <MapRulerControl />
      <MapPrintControl />
      <TimeSliderMapControl />
    </>}
    inert={inert}
    isLocked={mapIsLocked}
    onMapLoaded={setMap}
    sidebarOffsetPixels={sidebarOffsetPixels}
    >
    {map && <TileEventFeaturesProvider>
      {children}

      <ClustersLayer onShowClusterSelectPopup={onShowClusterSelectPopup} />

      {eventsEnabled && (eventVectorTilesEnabled
        ? <EventsTileLayers onEventClick={onSelectEvent} />
        : <EventsLayer
          onEventClick={onSelectEvent}
          bounceEventIDs={bounceEventIDs}
        />)}

      {subjectsEnabled && <SubjectsLayer mapImages={mapImages} onSubjectClick={onSelectSubject} />}

      {hasGear && <GearLayer onGearClick={onSelectGear} />}

      <MapImagesLayer />

      <UserCurrentLocationLayer onIconClick={onCurrentUserLocationClick} />

      {subjectsEnabled && <StaticSensorsLayer />}

      {subjectsEnabled && !!messageableMapSubjects.length && <MessageBadgeLayer onBadgeClick={onMessageBadgeClick} />}

      {eventsEnabled && <DelayedUnmount isMounted={!currentTab && !mapLocationSelection.isPickingLocation}>
        <div className='floating-report-filter'>
          <TrackerContext.Provider value={eventFilterTracker}>
            <EventFilter className='report-filter' />
          </TrackerContext.Provider>
        </div>
      </DelayedUnmount>}

      {isDrawingEventGeometry && <ReportGeometryDrawer />}

      {isSelectingEventLocation && <MapLocationSelectionOverview />}

      <div className='map-legends'>
        <div className='compass-wrapper'>
          {!mapIsLocked && <KeyboardHint className='map-keyboard-hint' />}

          <CursorGpsDisplay />

          <MapCompassControl className='map-compass-control' inert={mapIsLocked} />
        </div>

        <>
          <SubjectTrackLegend />
          {subjectHeatmapAvailable && <SubjectHeatmapLegend onClose={onSubjectHeatmapClose} />}
          {showReportHeatmap && <ReportsHeatmapLegend onClose={onCloseReportHeatmap} />}
          <PatrolTrackLegend />
        </>
      </div>

      <RightClickMarkerDropper />

      {subjectHeatmapAvailable && <SubjectHeatLayer />}
      {showReportHeatmap && <ReportsHeatLayer />}

      {subjectTracksVisible && <TracksLayer onPointClick={onTimepointClick} showTimepoints={showTrackTimepoints} />}
      {patrolTracksVisible && <PatrolStartStopLayer />}

      {patrolTracksVisible && <PatrolTracks onPointClick={onTimepointClick} />}

      {spatialFeaturesEnabled && <SpatialFeaturesLayer
        onFeatureClick={onFeatureClick}
      />}

      {analyzersEnabled && <AnalyzerLayer
        warningLines={analyzerWarningLines}
        criticalLines={analyzerCriticalLines}
        warningPolys={analyzerWarningPolys}
        criticalPolys={analyzerCriticalPolys}
        layerGroups={layerGroups}
        onAnalyzerGroupEnter={onAnalyzerGroupEnter}
        onAnalyzerGroupExit={onAnalyzerGroupExit}
        onAnalyzerFeatureClick={onAnalyzerFeatureClick}
        map={map}
        isSubjectSymbolsLayerReady={!!map.getLayer(SUBJECT_SYMBOLS)}
      />}

      {!!popup && <PopupLayer popup={popup} />}
    </TileEventFeaturesProvider>}

    {timeSliderActive && <TimeSlider />}

    <SleepDetector onSleepDetected={onSleepDetected} />
  </EarthRangerMap>;
};

export default Map;
