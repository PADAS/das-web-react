import { memo, useCallback, useContext, useEffect, useEffectEvent, useId, useMemo, useState } from 'react';
import { matchPath, Route, Routes, useLocation } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowLeftIcon } from '../common/images/icons/arrow-left.svg';
import { ReactComponent as BulletListIcon } from '../common/images/icons/bullet-list.svg';
import { ReactComponent as CrossIcon } from '../common/images/icons/cross.svg';
import { ReactComponent as DocumentIcon } from '../common/images/icons/document.svg';
import { ReactComponent as GearIcon } from '../common/images/icons/gear.svg';
import { ReactComponent as LayersIcon } from '../common/images/icons/layers.svg';
import { ReactComponent as MarkerFeedIcon } from '../common/images/icons/marker-feed.svg';
import { ReactComponent as OtusIcon } from '../common/images/icons/otus.svg';
import { ReactComponent as PatrolIcon } from '../common/images/icons/patrol.svg';
import { ReactComponent as SubjectsIcon } from '../common/images/icons/subjects.svg';
import { ReactComponent as TableIcon } from '../common/images/icons/table.svg';

import { addOtusUnreadThread, clearOtusUnreadThreads } from '../ducks/otus-unread-threads';
import { addUpdatedEvent, clearUpdatedEvents } from '../ducks/updated-events';
import { detailViewPattern, getCurrentIdFromURL, getCurrentTabFromURL, tabPath } from '../utils/navigation';
import { FEED_CATEGORY } from '../utils/analytics';
import {
  BREAKPOINTS,
  FIRST_HISTORY_ENTRY_STATE_KEY,
  PREVIEW_FEATURES,
  SIDEBAR_PANEL_ID,
  SIDEBAR_PANEL_TITLE_ID,
  SYSTEM_CONFIG_FLAGS,
  TAB_KEYS,
} from '../constants';
import { selectOtusUnreadThreadCount } from '../selectors/otus';
import { selectUpdatedEventCount } from '../selectors/updated-events';
import { SocketContext } from '../withSocketConnection';
import useNavigate from '../hooks/useNavigate';
import { usePatrolsPermissions } from '../hooks/usePermissions';
import { useMatchMedia, usePreviewFeature } from '../hooks';
import useOneTimeTip from '../hooks/useOneTimeTip';
import useFeedTableView, { useTableViewLink } from '../FeedTable/useFeedTableView';
import useReportsFeed from './useReportsFeed';

import AddItemButton from '../AddItemButton';
import Badge from '../Badge';
import CountAnnouncer from '../CountAnnouncer';
import EarthRangerLogo from '../EarthRangerLogo';
import FeatureTip from '../FeatureTip';
import Link from '../Link';
import PatrolDetailView from '../PatrolDetailView';
import SoundNotificationsPlayer from '../SoundNotificationsPlayer';

import EventsManager from './EventsManager';
import GearTab from './GearTab';
import MapLayersTab from './MapLayersTab';
import OtusTab from './OtusTab';
import OtusTipAnimation from './OtusTipAnimation';
import PatrolsFeed from './PatrolsFeed';
import PatrolsManager from './PatrolsManager';
import SettingsPane from './SettingsPane';
import SubjectsManager from './SubjectsManager';

import * as styles from './styles.module.scss';

// A bit longer than the tab's slide out, in case its transitionend never fires.
const CLOSING_UNMOUNT_DELAY = 450;

const LEGACY_EVENTS_TAB_KEY = 'reports';

export const OTUS_TIP_KEY = 'atlasIntroduction';

const SideBar = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar' });

  const eventsFeed = useReportsFeed();
  const { hasPatrolsReadPermission } = usePatrolsPermissions();
  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);
  const navigate = useNavigate();
  const patrolSchemasEnabled = usePreviewFeature(PREVIEW_FEATURES.PATROL_SCHEMAS);
  const [shouldShowOtusTip, markOtusTipSeen] = useOneTimeTip(OTUS_TIP_KEY);
  const subjectSchemasEnabled = usePreviewFeature(PREVIEW_FEATURES.SUBJECT_SCHEMAS);

  const analyzersEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS]);
  const eventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const hasGear = useSelector((state) => state.data.gear.hasGear);
  const isGearEndpointUnavailable = useSelector((state) => state.data.gear.gearEndpointUnavailable);
  const isGearInitialLoadInProgress = useSelector((state) => state.data.gear.initialLoadInProgress);
  const isGearLoading = useSelector((state) => state.data.gear.loading);
  const isSideBarShown = useSelector((state) => state.view.sideBar.showSideBar);
  const otusUnreadThreadCount = useSelector(selectOtusUnreadThreadCount);
  const otusUrl = useSelector((state) => state.view.systemConfig.otusUrl);
  const patrolManagementEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]);
  const spatialFeaturesEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);
  const updatedEventCount = useSelector(selectUpdatedEventCount);
  const userConfigLoaded = useSelector((state) => state.view.systemConfig.userConfigLoaded);

  const socket = useContext(SocketContext);

  const otusLinkId = useId();

  const [otusTipContainer, setOtusTipContainer] = useState(null);
  const [shouldFocusOtusInput, setShouldFocusOtusInput] = useState(false);
  const [tabLocation, setTabLocation] = useState(null);

  const canReadPatrols = patrolManagementEnabled && hasPatrolsReadPermission;

  const currentTab = getCurrentTabFromURL(location.pathname);

  const isLegacyEventURL = currentTab === LEGACY_EVENTS_TAB_KEY;
  const shouldShowLayersTab = analyzersEnabled || spatialFeaturesEnabled || subjectsEnabled || eventsEnabled;

  const isEventDetailViewActive = eventsEnabled
    && !!matchPath(detailViewPattern(TAB_KEYS.EVENTS), location.pathname);

  const shouldShowOtusTab = !!otusUrl;
  const shouldShowSubjectsTab = subjectsEnabled && subjectSchemasEnabled;

  const isOtusTabActive = shouldShowOtusTab && currentTab === TAB_KEYS.OTUS;

  // The rail that holds the Atlas link is hidden below the medium layout.
  const isOtusTipShown = shouldShowOtusTab
    && shouldShowOtusTip
    && isMediumLayoutOrLarger
    && isSideBarShown
    && !isOtusTabActive;

  const isGearStillResolving = !isGearEndpointUnavailable
    && (isGearInitialLoadInProgress || (isGearLoading && !hasGear));
  // Only the signed-in status request says whether the Otus tab is on.
  const otusStillResolving = !otusUrl && !userConfigLoaded;
  const subjectsTabStillResolving = !shouldShowSubjectsTab && !userConfigLoaded;

  const enabledTabKeys = useMemo(() => ({
    ...TAB_KEYS,
    EVENTS: eventsEnabled ? TAB_KEYS.EVENTS : undefined,
    GEAR: hasGear ? TAB_KEYS.GEAR : undefined,
    LAYERS: shouldShowLayersTab ? TAB_KEYS.LAYERS : undefined,
    OTUS: shouldShowOtusTab ? TAB_KEYS.OTUS : undefined,
    PATROLS: canReadPatrols ? TAB_KEYS.PATROLS : undefined,
    SUBJECTS: shouldShowSubjectsTab ? TAB_KEYS.SUBJECTS : undefined,
  }), [canReadPatrols, eventsEnabled, hasGear, shouldShowLayersTab, shouldShowOtusTab, shouldShowSubjectsTab]);

  const isSideBarOpen = !!currentTab && Object.values(enabledTabKeys).includes(currentTab.toLowerCase());

  const onActiveOtusLinkClick = (event) => {
    if (event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();

      navigate('/');
    }
  };

  // Link keeps its ref to itself, so the tip finds the link by its id.
  const getOtusLink = useCallback(() => document.getElementById(otusLinkId), [otusLinkId]);

  // Someone who chose to try Atlas lands in its message box, ready to type.
  const openOtusFromTip = useCallback(() => {
    markOtusTipSeen();
    setShouldFocusOtusInput(true);
    navigate(tabPath(TAB_KEYS.OTUS));
  }, [markOtusTipSeen, navigate]);

  const onFocusOtusInput = useCallback(() => setShouldFocusOtusInput(false), []);

  const otusTipSteps = useMemo(() => [{
    badge: t('otusTip.badgeLabel'),
    badgePlacement: 'inline',
    body: t('otusTip.bodyMessage'),
    media: <OtusTipAnimation
      agentMessage={t('otusTip.animationAgentMessage')}
      userMessage={t('otusTip.animationUserMessage')}
    />,
    mediaLabel: t('otusTip.animationButtonLabel'),
    onMediaClick: openOtusFromTip,
    title: t('otusTip.title'),
  }], [openOtusFromTip, t]);

  // Decided by the URL, since the panel still shows Atlas while it slides out.
  const onOtusReply = useCallback((threadId) => {
    if (!isOtusTabActive) dispatch(addOtusUnreadThread(threadId));
  }, [dispatch, isOtusTabActive]);

  // The tab keeps rendering its last open location while it slides out.
  if (isSideBarOpen && tabLocation?.key !== location.key) {
    setTabLocation(location);
  }

  const isSideBarClosing = !isSideBarOpen && !!tabLocation;
  const displayedPathname = (tabLocation ?? location).pathname;
  const displayedTab = getCurrentTabFromURL(displayedPathname);

  // The tab that slides out keeps its view, table or list, until it is gone.
  const { canShowTableView, isTableView, toggleTableView } = useFeedTableView(displayedTab);
  useTableViewLink();
  const isFeedDisplayed = (displayedTab === TAB_KEYS.EVENTS || displayedTab === TAB_KEYS.PATROLS)
    && !getCurrentIdFromURL(displayedPathname);

  const shouldHideDefaultHeader = (patrolSchemasEnabled
    && canReadPatrols
    && !!matchPath(detailViewPattern(TAB_KEYS.PATROLS), displayedPathname))
    || (eventsEnabled && !!matchPath(detailViewPattern(TAB_KEYS.EVENTS), displayedPathname))
    || (shouldShowOtusTab && displayedTab === TAB_KEYS.OTUS)
    || (shouldShowSubjectsTab && !!matchPath(detailViewPattern(TAB_KEYS.SUBJECTS), displayedPathname));

  const onBackButtonClick = () => {
    if (
      location.key === 'default'
      || location.state?.[FIRST_HISTORY_ENTRY_STATE_KEY]
      || location.state?.comesFromLogin
      || location.state?.comesFromLngLatRedirection
    ) {
      navigate(tabPath(currentTab));
    } else {
      navigate(-1);
    }
  };

  const onEventUpdate = useEffectEvent((payload) => {
    if (payload.matches_current_filter
      && (!isSideBarOpen || currentTab !== TAB_KEYS.EVENTS || isEventDetailViewActive)) {
      dispatch(addUpdatedEvent(payload.event_id));
    }
  });

  const onTabTransitionEnd = (event) => {
    if (isSideBarClosing && event.target === event.currentTarget && event.propertyName === 'transform') {
      setTabLocation(null);
    }
  };

  useEffect(() => {
    if (isLegacyEventURL){
      navigate(
        eventsEnabled ? location.pathname.replace(LEGACY_EVENTS_TAB_KEY, TAB_KEYS.EVENTS) : '/',
        { replace: true }
      );
    }
  }, [eventsEnabled, isLegacyEventURL, location.pathname, navigate]);

  useEffect(() => {
    if (currentTab
      && !Object.values(enabledTabKeys).includes(currentTab.toLowerCase())
      && !isLegacyEventURL
      && !(currentTab === TAB_KEYS.GEAR && isGearStillResolving)
      && !(currentTab === TAB_KEYS.OTUS && otusStillResolving)
      && !(currentTab === TAB_KEYS.SUBJECTS && subjectsTabStillResolving)) {
      navigate('/', { replace: true });
    }
  }, [
    currentTab,
    enabledTabKeys,
    isGearStillResolving,
    isLegacyEventURL,
    navigate,
    otusStillResolving,
    subjectsTabStillResolving,
  ]);

  useEffect(() => {
    if (updatedEventCount && currentTab === TAB_KEYS.EVENTS && !isEventDetailViewActive) {
      dispatch(clearUpdatedEvents());
    }
  }, [currentTab, dispatch, isEventDetailViewActive, updatedEventCount]);

  // Opening Atlas shows the conversations answered while it was closed.
  useEffect(() => {
    if (isOtusTabActive && otusUnreadThreadCount) dispatch(clearOtusUnreadThreads());
  }, [dispatch, isOtusTabActive, otusUnreadThreadCount]);

  // Opening Atlas introduces it better than the tip would.
  useEffect(() => {
    if (isOtusTabActive && shouldShowOtusTip) markOtusTipSeen();
  }, [isOtusTabActive, markOtusTipSeen, shouldShowOtusTip]);

  useEffect(() => {
    if (socket) {
      const [, newEventFnRef] = socket.on('new_event', onEventUpdate);
      const [, updateEventFnRef] = socket.on('update_event', onEventUpdate);

      return () => {
        socket.off('new_event', newEventFnRef);
        socket.off('update_event', updateEventFnRef);
      };
    }
  }, [socket]);

  useEffect(() => {
    if (isSideBarClosing) {
      const unmountTimeout = setTimeout(() => setTabLocation(null), CLOSING_UNMOUNT_DELAY);

      return () => clearTimeout(unmountTimeout);
    }
  }, [isSideBarClosing]);

  return <nav className={`${styles.sideBar} ${isSideBarShown ? '' : 'hidden'}`}>
    {/* Outside the rail, which small layouts hide. */}
    {eventsEnabled && <CountAnnouncer
      count={updatedEventCount}
      message={t('eventsLinkWithUpdatesLabel', { count: updatedEventCount })}
    />}

    {shouldShowOtusTab && <CountAnnouncer
      count={otusUnreadThreadCount}
      message={t('otusLinkWithUnreadLabel', { count: otusUnreadThreadCount })}
    />}

    <div className={`${styles.verticalNav} ${isSideBarOpen ? 'open' : ''} ${isOtusTipShown ? styles.withTip : ''}`}>
      {eventsEnabled && <Link
        aria-label={updatedEventCount
          ? t('eventsLinkWithUpdatesLabel', { count: updatedEventCount })
          : undefined}
        className={`${styles.navItem} ${currentTab === TAB_KEYS.EVENTS ? styles.active : ''}`}
        to={tabPath(TAB_KEYS.EVENTS)}
      >
        <DocumentIcon aria-hidden="true" />

        {!!updatedEventCount && <Badge aria-hidden="true" className={styles.badge} count={updatedEventCount} />}

        <SoundNotificationsPlayer />

        <span>{t('eventsLink')}</span>
      </Link>}

      {canReadPatrols && <Link
        className={`${styles.navItem} ${currentTab === TAB_KEYS.PATROLS ? styles.active : ''}`}
        to={tabPath(TAB_KEYS.PATROLS)}
      >
        <PatrolIcon aria-hidden="true" />

        <span>{t('patrolsLink')}</span>
      </Link>}

      {shouldShowSubjectsTab && <Link
        className={`${styles.navItem} ${currentTab === TAB_KEYS.SUBJECTS ? styles.active : ''}`}
        to={tabPath(TAB_KEYS.SUBJECTS)}
      >
        <SubjectsIcon aria-hidden="true" />

        <span>{t('subjectsLink')}</span>
      </Link>}

      {hasGear && <Link
        className={`${styles.navItem} ${currentTab === TAB_KEYS.GEAR ? styles.active : ''}`}
        to={tabPath(TAB_KEYS.GEAR)}
      >
        <MarkerFeedIcon aria-hidden="true" />

        <span>{t('gearLink')}</span>
      </Link>}

      {shouldShowLayersTab && <Link
        className={`${styles.navItem} ${currentTab === TAB_KEYS.LAYERS ? styles.active : ''}`}
        to={tabPath(TAB_KEYS.LAYERS)}
      >
        <LayersIcon aria-hidden="true" />

        <span>{t('layersLink')}</span>
      </Link>}

      {shouldShowOtusTab && <Link
        aria-label={otusUnreadThreadCount
          ? t('otusLinkWithUnreadLabel', { count: otusUnreadThreadCount })
          : undefined}
        className={`${styles.navItem} ${currentTab === TAB_KEYS.OTUS ? styles.active : ''}`}
        id={otusLinkId}
        onClick={isOtusTabActive ? onActiveOtusLinkClick : undefined}
        to={tabPath(TAB_KEYS.OTUS)}
      >
        <OtusIcon aria-hidden="true" />

        {!!otusUnreadThreadCount && <Badge
          aria-hidden="true"
          className={styles.badge}
          count={otusUnreadThreadCount}
        />}

        <span>{t('otusLink')}</span>
      </Link>}

      {/* Right after the link, so the tip is the next stop for keyboards and screen readers. */}
      {shouldShowOtusTab && <div ref={setOtusTipContainer} />}

      {!!otusTipContainer && <FeatureTip
        container={otusTipContainer}
        doneButtonLabel={t('otusTip.tryItButtonLabel')}
        onClose={markOtusTipSeen}
        onDone={openOtusFromTip}
        placement="right-start"
        show={isOtusTipShown}
        steps={otusTipSteps}
        target={getOtusLink}
      />}

      <Link
        className={`${styles.navItem} ${currentTab === TAB_KEYS.SETTINGS ? styles.active : ''}`}
        to={tabPath(TAB_KEYS.SETTINGS)}
      >
        <GearIcon aria-hidden="true" />

        <span>{t('settingsLink')}</span>
      </Link>
    </div>

    <div className={`${styles.tabsContainer} ${isSideBarOpen ? 'open' : ''} ${isFeedDisplayed && isTableView ? styles.tableView : ''}`}>
      <div
        aria-label={isSideBarOpen ? t('panelLabel') : undefined}
        className={`${styles.tab} ${isSideBarOpen ? 'open' : ''}`}
        data-testid="sideBar-tab"
        id={SIDEBAR_PANEL_ID}
        inert={isSideBarClosing}
        onTransitionEnd={onTabTransitionEnd}
        role={isSideBarOpen ? 'region' : undefined}
        tabIndex={-1}
      >
        <div className={styles.printLogo}>
          <EarthRangerLogo alt="" type="horizontal" />
        </div>

        {(isSideBarOpen || isSideBarClosing) && !shouldHideDefaultHeader && <div className={styles.header}>
          <div className={styles.title}>
            {(displayedTab === TAB_KEYS.EVENTS || displayedTab === TAB_KEYS.PATROLS) && <div>
              {getCurrentIdFromURL(displayedPathname)
                ? <button
                  aria-label={t('backButtonLabel')}
                  className={styles.backButton}
                  data-testid="sideBar-backDetailViewButton"
                  onClick={onBackButtonClick}
                  title={t('backButtonTitle')}
                  type="button"
                >
                  <ArrowLeftIcon aria-hidden="true" className={styles.backButtonIcon} />
                </button>
                : <AddItemButton
                  analyticsMetadata={{ category: FEED_CATEGORY, location: 'Feed' }}
                  aria-label={t(displayedTab === TAB_KEYS.EVENTS ? 'addEventButtonLabel' : 'addPatrolButtonLabel')}
                  className={styles.addReport}
                  hideAddPatrolTab={displayedTab === TAB_KEYS.EVENTS}
                  hideAddEventTab={displayedTab === TAB_KEYS.PATROLS}
                  showLabel={false}
                  title={t(displayedTab === TAB_KEYS.EVENTS ? 'addEventButtonTitle' : 'addPatrolButtonTitle')}
                  variant="secondary"
                />}
            </div>}

            <h3 data-sidebar-panel-title id={SIDEBAR_PANEL_TITLE_ID} tabIndex={-1}>{t(`${displayedTab}Link`)}</h3>
          </div>

          <div className={styles.headerActions}>
            {isFeedDisplayed && canShowTableView && <button
              aria-label={t(isTableView ? 'showListButtonLabel' : 'showTableButtonLabel')}
              className={`${styles.tableViewButton} ${isTableView ? styles.active : ''}`}
              data-testid="sideBar-tableViewButton"
              onClick={toggleTableView}
              title={t(isTableView ? 'showListButtonLabel' : 'showTableButtonLabel')}
              type="button"
            >
              {isTableView
                ? <BulletListIcon aria-hidden="true" className={styles.tableViewButtonIcon} />
                : <TableIcon aria-hidden="true" className={styles.tableViewButtonIcon} />}
            </button>}

            <Link
              aria-label={t('closeButtonLabel')}
              className={styles.closeButton}
              title={t('closeButtonLabel')}
              to="/"
            >
              <CrossIcon aria-hidden="true" className={styles.closeButtonIcon} />
            </Link>
          </div>
        </div>}

        <div className={`${styles.tabBody} ${shouldHideDefaultHeader ? styles.noHeader : ''}`}>
          {/* Outside the routes so a tab switch keeps the frame mounted. */}
          {shouldShowOtusTab && <OtusTab
            isActive={displayedTab === TAB_KEYS.OTUS}
            onFocusInput={onFocusOtusInput}
            onReply={onOtusReply}
            shouldFocusInput={shouldFocusOtusInput}
            url={otusUrl}
          />}

          <Routes location={tabLocation ?? location}>
            {/* Gets rid of warning */}
            <Route path="/" element={null} />

            {eventsEnabled && <Route
              element={<EventsManager eventsFeed={eventsFeed} />}
              path={`${TAB_KEYS.EVENTS}/*`}
            />}

            {/* Legacy patrol routes */}
            {canReadPatrols && !patrolSchemasEnabled && <Route path={TAB_KEYS.PATROLS}>
              <Route index element={<PatrolsFeed />} />

              <Route path=":id/*" element={<PatrolDetailView />} />
            </Route>}

            {/* New patrol routes */}
            {canReadPatrols && patrolSchemasEnabled && <Route
              element={<PatrolsManager />}
              path={`${TAB_KEYS.PATROLS}/*`}
            />}

            {shouldShowSubjectsTab && <Route element={<SubjectsManager />} path={`${TAB_KEYS.SUBJECTS}/*`} />}

            {hasGear && <Route path={TAB_KEYS.GEAR} element={<div className={styles.gearRouteBody}>
              <GearTab />
            </div>} />}

            {shouldShowLayersTab && <Route path={TAB_KEYS.LAYERS} element={<MapLayersTab />} />}

            {shouldShowOtusTab && <Route path={TAB_KEYS.OTUS} element={null} />}

            <Route path={TAB_KEYS.SETTINGS} element={<SettingsPane />} />
          </Routes>
        </div>
      </div>
    </div>
  </nav>;
};

export default memo(SideBar);
