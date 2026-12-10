import { calcSidebarPaddingLeft } from '../../../utils/map';
import CallAbortedError from '../CallAbortedError';
import {
  FIT_MAX_ZOOM,
  LOG_PREFIX,
  NAVIGATION_OUTCOMES,
  PANEL_TITLE_TIMEOUT_MS,
  ROUTE_CHANGE_TIMEOUT_MS,
  SUBJECT_ZOOM,
  TOOL_STATUSES,
  TRACK_LOAD_TIMEOUT_MS,
} from '../constants';
import { FLIGHT_SPEED, MAP_CONTROLS_PADDING_PIXELS } from '../../../hooks/useJumpToLocation';
import { getCurrentTabFromURL } from '../../../utils/navigation';
import { isTrackFetchNeeded } from '../../../utils/tracks';
import { selectOtusTabWidth } from '../../../selectors/otus';
import { setTimeSliderState } from '../../../ducks/timeslider';
import {
  SIDEBAR_PANEL_ID,
  SIDEBAR_PANEL_TITLE_SELECTOR,
  TAB_KEYS,
  VERTICAL_NAV_RAIL_WIDTH_PIXELS,
} from '../../../constants';
import toolResult from '../toolResult';
import { USER_DATE_RANGE } from '../../../ducks/global-date-range';
import waitUntil from '../waitUntil';

const FOCUSED_BY_ATLAS_ATTRIBUTE = 'data-focused-by-atlas';

// Narrower than this, a subject is centred across the map, panel included.
const MIN_FRAMING_WIDTH_PIXELS = 150;
const SMALL_LAYOUT_RIGHT_PADDING_PIXELS = 12;

// Focus inside the cross-origin frame shows as the frame element itself.
const isFocusInOtusFrame = (pathname) => getCurrentTabFromURL(pathname) === TAB_KEYS.OTUS
  && document.activeElement?.tagName === 'IFRAME';

const isFocusLost = () => !document.activeElement
  || document.activeElement === document.body
  || document.activeElement.tagName === 'IFRAME';

// Browsers that ignore focusVisible draw no ring for a programmatic focus, so
// the attribute is styled as :focus-visible is until focus moves on.
const focusVisibly = (element) => {
  element.setAttribute(FOCUSED_BY_ATLAS_ATTRIBUTE, '');
  element.addEventListener('blur', () => element.removeAttribute(FOCUSED_BY_ATLAS_ATTRIBUTE), { once: true });
  element.focus({ focusVisible: true });
};

const isFocusHeldByAtlas = () => !!document.activeElement?.hasAttribute(FOCUSED_BY_ATLAS_ATTRIBUTE);

// The route change hides the Otus panel or the title Atlas focused, which
// drops focus to the body, so the panel takes it until the new title shows.
const focusOpenedPanel = async (elementFocusedBefore, textFocusedBefore) => {
  const findPanel = () => document.getElementById(SIDEBAR_PANEL_ID);
  const isFocusLeftToAtlas = () => isFocusLost()
    || [elementFocusedBefore, findPanel()].includes(document.activeElement);
  // A tab's own title stays mounted from one tab to the next, renamed.
  const findNewPanelTitle = () => [...(findPanel()?.querySelectorAll(SIDEBAR_PANEL_TITLE_SELECTOR) ?? [])]
    .find((title) => title !== elementFocusedBefore || title.textContent !== textFocusedBefore);

  if (findPanel() && isFocusLeftToAtlas()) focusVisibly(findPanel());

  const isTitleShown = await waitUntil(findNewPanelTitle, PANEL_TITLE_TIMEOUT_MS);
  if (isTitleShown && isFocusLeftToAtlas()) focusVisibly(findNewPanelTitle());
};

// A call given up on may still be awaiting, so its changes throw once aborted.
const createToolContext = (options) => {
  const getEnvironment = options.getEnvironment;
  const signal = options.signal;
  const store = options.store;
  let cameraSession;

  const checkNotAborted = () => {
    if (signal.aborted) throw new CallAbortedError();
  };

  const dispatch = (action) => {
    checkNotAborted();

    return store.dispatch(action);
  };

  const getState = () => store.getState();

  const warn = (message) => console.warn(`${LOG_PREFIX} ${options.name}: ${message}`);

  const refuse = (reason) => {
    warn(`refused, ${reason}`);

    return toolResult(`Nothing changed: ${reason}.`, TOOL_STATUSES.REFUSED);
  };

  const isFlagOn = (flag) => !!getState().view.systemConfig[flag];

  // Closing the slider puts back the user's own date range and track length.
  const closeTimeSlider = () => {
    const state = getState();
    if (!state.view.timeSliderState.active) return '';

    const hasSessionSettings = !!state.data.eventFilter.filter.date_range[USER_DATE_RANGE]
      || !!state.view.trackSettings.sessionLengthAndOrigin;
    dispatch(setTimeSliderState(false));

    return hasSessionSettings
      ? ' Closed the time slider first, which put back the user\'s own date range and track length.'
      : ' Closed the time slider first.';
  };

  // The date an open time slider shows the map at, which is the end of its
  // range until the user moves it.
  const getTimeSliderDate = () => {
    const state = getState();
    if (!state.view.timeSliderState.active) return null;

    return state.view.timeSliderState.virtualDate
      ?? state.data.eventFilter.filter.date_range.upper
      ?? new Date().toISOString();
  };

  // Read before the call navigates or moves, so Back returns to it.
  const getCameraSession = () => {
    if (cameraSession === undefined) cameraSession = options.cameraHistory.begin(options.batch);

    return cameraSession;
  };

  const moveCamera = async (performMove) => {
    checkNotAborted();
    await options.cameraHistory.move(getCameraSession(), performMove, signal);
    checkNotAborted();
  };

  const jumpTo = (coordinates, zoom, jumpOptions) => getEnvironment().jumpToLocation(coordinates, zoom, jumpOptions);

  // Over 3D terrain only a flight lands at its zoom above the ground.
  const flyTo = (coordinates, zoom) => jumpTo(coordinates, zoom, { isFlight: true });

  // A bbox without area would make the fit zoom all the way in.
  const fitBounds = (bbox, fitOptions) => {
    if (bbox[0] === bbox[2] && bbox[1] === bbox[3]) {
      flyTo([bbox[0], bbox[1]]);
    } else {
      jumpTo([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], undefined, { maxZoom: FIT_MAX_ZOOM, ...fitOptions });
    }
  };

  const calcFramingPadding = (bottomInsetPixels = 0) => {
    const environment = getEnvironment();
    const mapRect = environment.map.getContainer().getBoundingClientRect();
    const left = calcSidebarPaddingLeft({
      isMediumLayoutOrLarger: environment.isMediumLayoutOrLarger,
      isNavigationMenuExpanded: getState().view.sideBar.isNavigationMenuExpanded,
      otusTabWidth: selectOtusTabWidth(getState()),
      pathname: environment.location.pathname,
    }) ?? (environment.isMediumLayoutOrLarger ? VERTICAL_NAV_RAIL_WIDTH_PIXELS : 0);
    const right = environment.isMediumLayoutOrLarger ? MAP_CONTROLS_PADDING_PIXELS : SMALL_LAYOUT_RIGHT_PADDING_PIXELS;

    return {
      // Half the room below the top at most, so a short map still frames it.
      bottom: Math.min(bottomInsetPixels, mapRect.height / 3),
      left: mapRect.width - left - right >= MIN_FRAMING_WIDTH_PIXELS ? left : 0,
      right,
      // Leaves the subject's popup room above it.
      top: Math.round(mapRect.height / 3),
    };
  };

  // The framing padding is for this move only, so later moves centre as usual.
  const frameSubject = (coordinates, zoom = SUBJECT_ZOOM, cameraOptions) => getEnvironment().map.flyTo({
    ...cameraOptions,
    center: coordinates,
    padding: cameraOptions?.padding ?? calcFramingPadding(),
    retainPadding: false,
    speed: FLIGHT_SPEED,
    zoom,
  });

  // A track counts once it covers the window the map fetches tracks for, so
  // one already stored that does is used at once, as no fetch starts for it.
  const waitForTracks = (ids) => waitUntil(
    () => ids.every((id) => !isTrackFetchNeeded(getState(), id)),
    TRACK_LOAD_TIMEOUT_MS,
    store
  );

  const navigateTo = async (path, navigationOptions = {}) => {
    const environment = getEnvironment();

    // The browser's entry, as Back may have left a path the app still shows.
    if (environment.readHistoryEntry().pathname === path) {
      if (navigationOptions.navigationData) {
        checkNotAborted();
        environment.setNavigationData(navigationOptions.navigationData);
      }

      return NAVIGATION_OUTCOMES.OPENED;
    }

    if (environment.isNavigationBlocked && !navigationOptions.shouldPromptIfBlocked) return NAVIGATION_OUTCOMES.BLOCKED;

    checkNotAborted();
    const pathnameBefore = environment.location.pathname;
    const elementFocusedBefore = document.activeElement;
    const textFocusedBefore = elementFocusedBefore?.textContent;
    const shouldMoveFocus = isFocusInOtusFrame(pathnameBefore) || isFocusHeldByAtlas();
    const navigate = () => environment.navigate(path, undefined, navigationOptions.navigationData);

    if (environment.isNavigationBlocked) {
      navigate();
    } else {
      options.cameraHistory.recordNavigation(options.batch, getCameraSession(), navigate);
    }

    if (environment.isNavigationBlocked) return NAVIGATION_OUTCOMES.PROMPTED;

    // Only the browser's latest entry counts, not a Back rendered before it,
    // and a redirect, such as a hidden tab's, replaces that entry.
    await waitUntil(
      () => getEnvironment().location.key === getEnvironment().readHistoryEntry().key,
      ROUTE_CHANGE_TIMEOUT_MS
    );
    if (getEnvironment().location.pathname !== path) return NAVIGATION_OUTCOMES.REDIRECTED;

    if (shouldMoveFocus) focusOpenedPanel(elementFocusedBefore, textFocusedBefore);

    return NAVIGATION_OUTCOMES.OPENED;
  };

  return {
    calcFramingPadding,
    checkNotAborted,
    closeTimeSlider,
    dispatch,
    fitBounds,
    flyTo,
    frameSubject,
    getEnvironment,
    getState,
    getTimeSliderDate,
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
