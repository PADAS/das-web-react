import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import mapboxgl from 'mapbox-gl';
import { loadProgressBar } from 'axios-progress-bar';
import { Slide, toast, ToastContainer } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import ReactGA4 from 'react-ga4';

import { createUserAnalyticsData, setUserRole } from './utils/analytics';

import { fetchAnalyzers } from './ducks/analyzers';
import { fetchDefaultPatrolSegmentTypeSchema } from './ducks/patrol-schemas';
import { fetchEventCategories } from './ducks/event-categories';
import { fetchEventsSchema } from './ducks/event-schemas';
import { fetchEventTypes } from './ducks/event-types';
import { fetchFeaturesets } from './ducks/features';
import { fetchMaps } from './ducks/maps';
import { fetchPatrolTeamAndTrackingOptions } from './ducks/patrols';
import { fetchPatrolTypes } from './ducks/patrol-types';
import { fetchAllGear, GEAR_LIST_POLL_INTERVAL_MS } from './ducks/gear';
import { fetchSubjectGroups } from './ducks/subjects';
import { fetchSubjectTypes } from './ducks/subject-types';
import { fetchSystemStatus } from './ducks/system-status';
import { getCurrentIdFromURL, getCurrentTabFromURL } from './utils/navigation';
import { BREAKPOINTS, PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from './constants';
import { selectActiveUser, selectIsGeoPermissionRestricted, selectIsSignedInUserLoaded } from './selectors/user';
import { setDefaultCustomTrackLength, setTrackLength } from './ducks/tracks';
import { showToast } from './utils/toast';
import useFeedTableView from './FeedTable/useFeedTableView';
import useNavigate from './hooks/useNavigate';
import { useMatchMedia, usePreviewFeature } from './hooks';

import AtlasToolsProvider from './AtlasTools';
import Map from './Map';
import MapDrawingToolsContextProvider from './MapDrawingTools/ContextProvider';
import ModalRenderer from './ModalRenderer';
import Nav from './Nav';
import PrintTitle from './PrintTitle';
import ServiceWorkerWatcher from './ServiceWorkerWatcher';
import ErrorMessage from './ErrorMessage';
import SideBar from './SideBar';
import { SidebarScrollProvider } from './SidebarScrollContext';
import WithSocketContext, { SocketContext } from './withSocketConnection';

import 'axios-progress-bar/dist/nprogress.css';
import './App.scss';

import { MapContext } from './MapContext';

export const App = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();

  const { t } = useTranslation('errors');

  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);
  const subjectSchemasEnabled = usePreviewFeature(PREVIEW_FEATURES.SUBJECT_SCHEMAS);

  const activeUser = useSelector(selectActiveUser);
  const homeMap = useSelector((state) => state.view.homeMap);
  const isNavigationMenuExpanded = useSelector((state) => state.view.sideBar.isNavigationMenuExpanded);
  const isSignedInUserLoaded = useSelector(selectIsSignedInUserLoaded);
  const mapLocationSelection = useSelector((state) => state.view.mapLocationSelection);
  const mapPosition = useSelector((state) => state.data.mapPosition);
  const serverVersion = useSelector((state) => state.data?.systemStatus?.server?.version);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);
  const mapboxSupported = useMemo(() => !!mapboxgl.supported(), []);

  const showGeoPermWarningMessage = useSelector(
    (state) => !!state.view.userLocation && selectIsGeoPermissionRestricted(state)
  );
  const trackSettings = useSelector((state) => state.view.trackSettings);

  const socket = useContext(SocketContext);

  const [isDragging, setDragState] = useState(false);
  const [map, setMap] = useState(null);

  const { isTableView } = useFeedTableView();

  const currentTab = getCurrentTabFromURL(location.pathname);
  // The table covers the map, so its controls leave the tab order.
  const isMapCoveredByTable = isTableView && !getCurrentIdFromURL(location.pathname);
  // On small layouts the expanded menu covers the whole screen.
  const isMapCoveredByNavigationMenu = isNavigationMenuExpanded && !isMediumLayoutOrLarger;
  let sidebarOpen = !!currentTab;

  const jumpToStartingLocation = useCallback((map) => {
    const urlParams = new URLSearchParams(location.search);
    const lnglat = urlParams.get('lnglat');

    if (lnglat) {
      const lngLatFromParams = lnglat.replace(' ', '').split(',').map((n) => parseFloat(n));

      urlParams.delete('lnglat');
      const remainingSearch = urlParams.toString();
      const newLocation = {
        ...location,
        search: remainingSearch ? `?${remainingSearch}` : ''
      };

      navigate(newLocation, { replace: true, state: { comesFromLngLatRedirection: true } });

      map.jumpTo({ center: lngLatFromParams, zoom: 16 });
    } else if (homeMap && !mapPosition?.center && !mapPosition?.zoom) {
      map.jumpTo({ center: homeMap.center, zoom: homeMap.zoom });
    }
  }, [homeMap, location, mapPosition, navigate]);

  const onMapHasLoaded = useCallback((map) => {
    setMap(map);
    jumpToStartingLocation(map);
    dispatch(fetchFeaturesets());
  }, [dispatch, jumpToStartingLocation]);

  const disallowDragAndDrop = useCallback((e) => {
    setDragState(true);
    e.preventDefault();
  }, []);

  const finishDrag = useCallback(() => {
    setDragState(false);
  }, []);

  const onDrop = useCallback((e) => {
    disallowDragAndDrop(e);
    finishDrag(e);
  }, [disallowDragAndDrop, finishDrag]);


  // set user scope for service worker caching
  useEffect(() => {
    if (navigator?.serviceWorker?.controller) {
      if (isSignedInUserLoaded) {
        navigator.serviceWorker.controller.postMessage({
          type: 'SET_SCOPE',
          scope: { hash: activeUser.id }
        });
      } else {
        // Clear scope when user logs out
        navigator.serviceWorker.controller.postMessage({
          type: 'SET_SCOPE',
          scope: { hash: null }
        });
      }
    }
  }, [activeUser.id, isSignedInUserLoaded]);

  useEffect(() => {
    if (activeUser.role) {
      setUserRole(activeUser.role);
    }
  }, [activeUser.role]);

  useEffect(() => {
    /* use these catch blocks to provide error toasts if/as desired */
    dispatch(fetchEventTypes());
    dispatch(fetchEventCategories());
    dispatch(fetchEventsSchema());
    dispatch(fetchMaps());
    dispatch(fetchSubjectGroups());
    dispatch(fetchAnalyzers());
    dispatch(fetchSystemStatus())
      .then((results = {}) => {
        if (results.patrol_enabled) {
          dispatch(fetchDefaultPatrolSegmentTypeSchema());
          dispatch(fetchPatrolTeamAndTrackingOptions());
          dispatch(fetchPatrolTypes());
        }
        if (results.track_length) {
          const { track_length } = results;
          const { defaultCustomTrackLength, length } = trackSettings;
          if (defaultCustomTrackLength === undefined || defaultCustomTrackLength === length) {
            dispatch(setTrackLength(track_length));
            dispatch(setDefaultCustomTrackLength(track_length));
          } else if (track_length !== defaultCustomTrackLength) {
            dispatch(setDefaultCustomTrackLength(track_length));
          }
        }
      })
      // fetchSystemStatus already logs the failure.
      .catch(() => {});

    // A spinner would cover the top bar's first control.
    loadProgressBar({ showSpinner: false }, axios);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (subjectsEnabled && subjectSchemasEnabled) {
      dispatch(fetchSubjectTypes());
    }
  }, [dispatch, subjectSchemasEnabled, subjectsEnabled]);

  useEffect(() => {
    dispatch(fetchAllGear());
    const intervalId = window.setInterval(() => {
      dispatch((innerDispatch, getState) => {
        const { gear } = getState().data;
        if (gear.gearEndpointUnavailable) return;
        if (!gear.loading) {
          innerDispatch(fetchAllGear());
        }
      });
    }, GEAR_LIST_POLL_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [dispatch]);

  useEffect(() => {
    if (showGeoPermWarningMessage) {
      // TODO: Missing i18n
      const toastId = showToast({
        message: 'Some data may only be displayed when you are near its location.',
        toastConfig: {
          autoClose: false,
          type: 'info',
          onClose: () => { },
        },
      });

      return () => toast.dismiss(toastId);
    }
  }, [showGeoPermWarningMessage]);

  useEffect(() => {
    if (!mapboxSupported && import.meta.env.PROD) {
      const userData = createUserAnalyticsData(activeUser, serverVersion);

      ReactGA4.event('MapboxGL not supported', {
        event_category: 'Client Hardware Issue',
        ...userData,
      });
    }
  }, [activeUser, mapboxSupported, serverVersion]);

  const mapLocationSelectionModeClass = mapLocationSelection.isPickingLocation ? 'picking-location-fullscreen' : '';

  return <div
    className={`App ${isDragging ? 'dragging' : ''} ${mapLocationSelectionModeClass}`}
    data-testid="app-wrapper"
    onDrop={onDrop}
    onDragLeave={finishDrag}
    onDragOver={disallowDragAndDrop}
    >
    <MapContext.Provider value={map}>
      <AtlasToolsProvider>
        <MapDrawingToolsContextProvider>
          <PrintTitle />

          <Nav />

          <div
            className={`app-container ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'} `
              + (isNavigationMenuExpanded ? 'navigation-menu-expanded' : '')}
          >
            {/* Before the map, so focus and screen readers reach it first. */}
            <SidebarScrollProvider>
              <SideBar map={map} />
            </SidebarScrollProvider>

            {mapboxSupported
              ? <Map
                inert={isMapCoveredByNavigationMenu || isMapCoveredByTable}
                map={map}
                onMapLoad={onMapHasLoaded}
                socket={socket}
              />
              : <ErrorMessage className='webgl-error-message' message={t('webGlDisabled')} />}

            <ModalRenderer />
          </div>

          <ServiceWorkerWatcher />
        </MapDrawingToolsContextProvider>
      </AtlasToolsProvider>
    </MapContext.Provider>

    <ToastContainer transition={Slide} />
  </div>;
};

const AppWithSocketContext = () => <WithSocketContext>
  <App />
</WithSocketContext>;

export default AppWithSocketContext;
