import calcJumpCoordinatesForBbox from '../calcJumpCoordinatesForBbox';
import { calcSidebarPaddingLeft } from '../../../utils/map';
import {
  FIT_MAX_ZOOM,
  LOG_PREFIX,
  ROUTE_CHANGE_TIMEOUT_MS,
  SUBJECT_ZOOM,
  TOOL_STATUSES,
  TRACK_LOAD_TIMEOUT_MS,
} from '../constants';
import { FLIGHT_SPEED, MAP_CONTROLS_PADDING_PIXELS } from '../../../hooks/useJumpToLocation';
import { getCurrentTabFromURL } from '../../../utils/navigation';
import { isTrackFetchNeeded } from '../../../utils/tracks';
import { selectOtusTabWidth } from '../../../selectors/otus';
import {
  SIDEBAR_PANEL_HEADING_ID,
  TAB_KEYS,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../../../constants';
import StepAbortedError from '../StepAbortedError';
import toolResult from '../toolResult';
import waitUntil from '../waitUntil';

// Narrower than this, a subject is centred across the map, panel included.
const MIN_FRAMING_WIDTH_PIXELS = 150;
const SMALL_LAYOUT_RIGHT_PADDING_PIXELS = 12;

export const NAVIGATION_OUTCOMES = {
  BLOCKED: 'blocked',
  OPENED: 'opened',
  PROMPTED: 'prompted',
  REDIRECTED: 'redirected',
};

// Focus inside the cross-origin frame shows as the frame element itself.
const isFocusInOtusFrame = (pathname) => getCurrentTabFromURL(pathname) === TAB_KEYS.OTUS
  && document.activeElement?.tagName === 'IFRAME';

// The Otus panel hides once the route changes, which drops focus to the body.
const focusOpenedPanelHeading = async () => {
  const isHeadingShown = await waitUntil(
    () => document.getElementById(SIDEBAR_PANEL_HEADING_ID),
    { timeoutMs: ROUTE_CHANGE_TIMEOUT_MS }
  );
  const isFocusLost = !document.activeElement
    || document.activeElement === document.body
    || document.activeElement.tagName === 'IFRAME';

  if (isHeadingShown && isFocusLost) document.getElementById(SIDEBAR_PANEL_HEADING_ID).focus();
};

// A call given up on may still be awaiting, so its changes throw once aborted.
const createToolContext = ({ batch, cameraHistory, getEnvironment, name, signal, store }) => {
  const checkNotAborted = () => {
    if (signal.aborted) throw new StepAbortedError();
  };

  const dispatch = (action) => {
    checkNotAborted();

    return store.dispatch(action);
  };

  const getState = () => store.getState();

  const warn = (message) => console.warn(`${LOG_PREFIX} ${name}: ${message}`);

  const refuse = (reason) => {
    warn(`refused, ${reason}`);

    return toolResult(`Nothing changed: ${reason}.`, TOOL_STATUSES.REFUSED);
  };

  const isFlagOn = (flag) => !!getState().view.systemConfig[flag];

  const beginCameraMove = () => {
    checkNotAborted();

    return cameraHistory.begin(batch);
  };

  const moveCamera = async (cameraSession, performMove) => {
    checkNotAborted();
    await cameraHistory.move(cameraSession, performMove, { signal });
    checkNotAborted();
  };

  const jumpTo = (coordinates, zoom, options) => getEnvironment().jumpToLocation(coordinates, zoom, options);

  // Over 3D terrain only a flight lands at its zoom above the ground.
  const flyTo = (coordinates, zoom) => jumpTo(coordinates, zoom, { isFlight: true });

  const fitBounds = (bbox) => {
    const coordinates = calcJumpCoordinatesForBbox(bbox);

    if (Array.isArray(coordinates[0])) {
      jumpTo(coordinates, undefined, { maxZoom: FIT_MAX_ZOOM });
    } else {
      flyTo(coordinates);
    }
  };

  // Centres a subject in the visible map, a third of the way up so its popup
  // has room above it.
  const calcFramingPadding = () => {
    const environment = getEnvironment();
    const mapRect = environment.map.getContainer().getBoundingClientRect();
    const left = calcSidebarPaddingLeft({
      isMediumLayoutOrLarger: environment.isMediumLayoutOrLarger,
      otusTabWidth: selectOtusTabWidth(getState()),
      pathname: environment.location.pathname,
    }) ?? (environment.isMediumLayoutOrLarger ? VERTICAL_NAV_RAIL_WIDTH_PIXELS : 0);
    const right = environment.isMediumLayoutOrLarger ? MAP_CONTROLS_PADDING_PIXELS : SMALL_LAYOUT_RIGHT_PADDING_PIXELS;

    return {
      bottom: 0,
      left: mapRect.width - left - right >= MIN_FRAMING_WIDTH_PIXELS ? left : 0,
      right,
      top: Math.round(mapRect.height / 3),
    };
  };

  const frameSubject = (coordinates, zoom = SUBJECT_ZOOM) => getEnvironment().map.flyTo({
    center: coordinates,
    padding: calcFramingPadding(),
    speed: FLIGHT_SPEED,
    zoom,
  });

  // A track counts once it covers the window the map fetches tracks for, so
  // one already stored that does is used at once, as no fetch starts for it.
  const waitForTracks = (ids) => waitUntil(
    () => ids.every((id) => !isTrackFetchNeeded(getState(), id)),
    { store, timeoutMs: TRACK_LOAD_TIMEOUT_MS }
  );

  // A path already open is replaced rather than pushed, so Back does not
  // land on the same view, and keeps its entry's camera.
  const navigateTo = async (path, { navigationData, shouldPromptIfBlocked = false } = {}) => {
    const environment = getEnvironment();
    const isPathOpen = environment.location.pathname === path;
    const wasFocusInOtusFrame = isFocusInOtusFrame(environment.location.pathname);

    if (environment.isNavigationBlocked && !isPathOpen) {
      if (!shouldPromptIfBlocked) return NAVIGATION_OUTCOMES.BLOCKED;

      checkNotAborted();
      environment.navigate(path, undefined, navigationData);

      return NAVIGATION_OUTCOMES.PROMPTED;
    }

    checkNotAborted();
    environment.navigate(
      path,
      isPathOpen ? { replace: true, state: environment.location.state } : undefined,
      navigationData
    );

    const isRouteOpen = await waitUntil(
      () => getEnvironment().location.pathname === path,
      { timeoutMs: ROUTE_CHANGE_TIMEOUT_MS }
    );
    if (!isRouteOpen) return NAVIGATION_OUTCOMES.REDIRECTED;

    if (wasFocusInOtusFrame) {
      checkNotAborted();
      await focusOpenedPanelHeading();
    }

    return NAVIGATION_OUTCOMES.OPENED;
  };

  return {
    beginCameraMove,
    calcFramingPadding,
    checkNotAborted,
    dispatch,
    fitBounds,
    flyTo,
    frameSubject,
    getEnvironment,
    getState,
    // For helpers that dispatch themselves, so they stop with the call too.
    guardedStore: { ...store, dispatch },
    isFlagOn,
    jumpTo,
    moveCamera,
    navigateTo,
    refuse,
    signal,
    store,
    waitForTracks,
    warn,
  };
};

export default createToolContext;
