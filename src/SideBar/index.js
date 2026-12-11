import { memo, useCallback, useContext, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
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
import {
  BREAKPOINTS,
  FIRST_HISTORY_ENTRY_STATE_KEY,
  NAVIGATION_MENU_BUTTON_ID,
  NAVIGATION_MENU_ID,
  PREVIEW_FEATURES,
  SIDEBAR_PANEL_ID,
  SIDEBAR_PANEL_TITLE_ID,
  SYSTEM_CONFIG_FLAGS,
  TAB_KEYS,
} from '../constants';
import { detailViewPattern, getCurrentIdFromURL, getCurrentTabFromURL, tabPath } from '../utils/navigation';
import { FEED_CATEGORY } from '../utils/analytics';
import { markFeatureTipSeen } from '../ducks/user-preferences';
import { selectIsFeatureTipSeen } from '../selectors/user-preferences';
import { selectOtusUnreadThreadCount } from '../selectors/otus';
import { selectUpdatedEventCount } from '../selectors/updated-events';
import { setIsNavigationMenuExpanded } from '../ducks/side-bar';
import { SocketContext } from '../withSocketConnection';
import useFeedTableView, { useTableViewLink } from '../FeedTable/useFeedTableView';
import { useMatchMedia, usePreviewFeature } from '../hooks';
import useNavigate from '../hooks/useNavigate';
import { usePatrolsPermissions } from '../hooks/usePermissions';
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
import GlobalMenu from './GlobalMenu';
import MapLayersTab from './MapLayersTab';
import NavigationMenuButton from './NavigationMenuButton';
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

export const FOCUS_OTUS_INPUT_STATE_KEY = 'focusOtusInput';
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
  const subjectSchemasEnabled = usePreviewFeature(PREVIEW_FEATURES.SUBJECT_SCHEMAS);

  const analyzersEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS]);
  const eventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const hasGear = useSelector((state) => state.data.gear.hasGear);
  const isGearEndpointUnavailable = useSelector((state) => state.data.gear.gearEndpointUnavailable);
  const isGearInitialLoadInProgress = useSelector((state) => state.data.gear.initialLoadInProgress);
  const isGearLoading = useSelector((state) => state.data.gear.loading);
  const isModalShown = useSelector((state) => state.view.modals.canShowModals && !!state.view.modals.modals.length);
  const isNavigationMenuExpanded = useSelector((state) => state.view.sideBar.isNavigationMenuExpanded);
  const isOtusTipSeen = useSelector((state) => selectIsFeatureTipSeen(state, OTUS_TIP_KEY));
  const isSideBarShown = useSelector((state) => state.view.sideBar.showSideBar);
  const otusUnreadThreadCount = useSelector(selectOtusUnreadThreadCount);
  const otusUrl = useSelector((state) => state.view.systemConfig.otusUrl);
  const patrolManagementEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]);
  const spatialFeaturesEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);
  const updatedEventCount = useSelector(selectUpdatedEventCount);
  const userConfigLoaded = useSelector((state) => state.view.systemConfig.userConfigLoaded);

  const socket = useContext(SocketContext);

  const navigationMenuBodyRef = useRef(null);
  const navigationMenuCloseButtonRef = useRef(null);

  const otusLinkId = useId();

  const [handledOtusInputFocusLocationKey, setHandledOtusInputFocusLocationKey] = useState(null);
  const [otusTipContainer, setOtusTipContainer] = useState(null);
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

  // Kept in the history entry, so a navigation the user cancels asks nothing.
  const shouldFocusOtusInput = isOtusTabActive
    && !!location.state?.[FOCUS_OTUS_INPUT_STATE_KEY]
    && location.key !== handledOtusInputFocusLocationKey;
  const shouldShowOtusTip = shouldShowOtusTab
    && !isOtusTipSeen
    && isSideBarShown
    && !isModalShown
    && !isNavigationMenuExpanded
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

  const markOtusTipSeen = useCallback(() => dispatch(markFeatureTipSeen(OTUS_TIP_KEY)), [dispatch]);

  // Link keeps its ref to itself, so the tip finds the link by its id.
  const getOtusLink = useCallback(() => document.getElementById(otusLinkId), [otusLinkId]);

  const getNavigationMenuButton = useCallback(() => document.getElementById(NAVIGATION_MENU_BUTTON_ID), []);

  const openOtusFromTip = () => {
    markOtusTipSeen();
    navigate(tabPath(TAB_KEYS.OTUS), { state: { [FOCUS_OTUS_INPUT_STATE_KEY]: true } });
  };

  const onFocusOtusInputRequestEnd = useCallback(
    () => setHandledOtusInputFocusLocationKey(location.key),
    [location.key]
  );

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

  // The top bar is inert on small layouts until the menu collapses.
  const collapseNavigationMenu = () => {
    flushSync(() => dispatch(setIsNavigationMenuExpanded(false)));
    document.getElementById(NAVIGATION_MENU_BUTTON_ID).focus();
  };

  const onEventUpdate = useEffectEvent((payload) => {
    if (payload.matches_current_filter
      && (!isSideBarOpen || currentTab !== TAB_KEYS.EVENTS || isEventDetailViewActive)) {
      dispatch(addUpdatedEvent(payload.event_id));
    }
  });

  const onNavigationMenuKeyDown = (event) => {
    if (event.key === 'Escape' && isNavigationMenuExpanded) {
      collapseNavigationMenu();
    }
  };

  // On small layouts the expanded menu leaves no room for the tab it opens.
  const onTabLinkClick = (event, onClick) => {
    onClick?.(event);

    if (isNavigationMenuExpanded && !isMediumLayoutOrLarger) {
      collapseNavigationMenu();
    }
  };

  const onTabTransitionEnd = (event) => {
    if (isSideBarClosing && event.target === event.currentTarget && event.propertyName === 'transform') {
      setTabLocation(null);
    }
  };

  // On small layouts the menu covers the whole screen, top bar included.
  useEffect(() => {
    if (isNavigationMenuExpanded && !isMediumLayoutOrLarger) {
      navigationMenuCloseButtonRef.current.focus();
    }
  }, [isMediumLayoutOrLarger, isNavigationMenuExpanded]);

  // Widening the layout unmounts the focused close button, dropping focus.
  useEffect(() => {
    if (isNavigationMenuExpanded && isMediumLayoutOrLarger && document.activeElement === document.body) {
      document.getElementById(NAVIGATION_MENU_BUTTON_ID).focus();
    }
  }, [isMediumLayoutOrLarger, isNavigationMenuExpanded]);

  // Scrolls back as it collapses, or the tab links would pop in at the end.
  useEffect(() => {
    if (!isNavigationMenuExpanded) {
      navigationMenuBodyRef.current.scrollTop = 0;
    }
  }, [isNavigationMenuExpanded]);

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
    if (isOtusTabActive && !isOtusTipSeen) markOtusTipSeen();
  }, [isOtusTabActive, isOtusTipSeen, markOtusTipSeen]);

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

  const renderTabLink = (tabKey, Icon, label, tabLinkOptions) => <li>
    <Link
      aria-current={currentTab === tabKey ? 'page' : undefined}
      aria-label={tabLinkOptions?.ariaLabel}
      className={styles.tabLink}
      id={tabLinkOptions?.id}
      onClick={(event) => onTabLinkClick(event, tabLinkOptions?.onClick)}
      title={isNavigationMenuExpanded ? undefined : label}
      to={tabPath(tabKey)}
    >
      <Icon aria-hidden="true" className={styles.tabLinkIcon} />

      {tabLinkOptions?.children}

      <span className={styles.tabLinkLabel}>{label}</span>
    </Link>
  </li>;

  return <>
    {/* Outside the sidebar, as hidden or inert content announces nothing. */}
    {eventsEnabled && <CountAnnouncer
      count={updatedEventCount}
      message={t('eventsLinkWithUpdatesLabel', { count: updatedEventCount })}
    />}

    {shouldShowOtusTab && <CountAnnouncer
      count={otusUnreadThreadCount}
      message={t('otusLinkWithUnreadLabel', { count: otusUnreadThreadCount })}
    />}

    <div className={`${styles.sideBar} ${isSideBarShown ? '' : styles.hidden}`} inert={!isSideBarShown}>
      <div
        className={`${styles.navigationMenu} ${isNavigationMenuExpanded ? styles.expanded : ''}`}
        id={NAVIGATION_MENU_ID}
        onKeyDown={onNavigationMenuKeyDown}
        // Keeps focus inside when clicked, so Escape still reaches the menu.
        tabIndex={-1}
      >
        {isMediumLayoutOrLarger
          ? <div className={styles.menuButtonBar}>
            <NavigationMenuButton className={styles.menuButton} iconClassName={styles.menuButtonIcon} />
          </div>
          : <div className={styles.navigationMenuHeader}>
            <button
              aria-label={t('navigationMenuCloseButtonLabel')}
              className={styles.navigationMenuCloseButton}
              onClick={collapseNavigationMenu}
              ref={navigationMenuCloseButtonRef}
              title={t('navigationMenuCloseButtonLabel')}
              type="button"
            >
              <CrossIcon aria-hidden="true" className={styles.navigationMenuCloseButtonIcon} />
            </button>

            <EarthRangerLogo className={styles.navigationMenuLogo} />
          </div>}

        <div className={styles.navigationMenuBody} ref={navigationMenuBodyRef}>
          <nav aria-label={t('navigationLabel')}>
            <ul className={styles.tabLinks}>
              {eventsEnabled && renderTabLink(TAB_KEYS.EVENTS, DocumentIcon, t('eventsLink'), {
                ariaLabel: updatedEventCount
                  ? t('eventsLinkWithUpdatesLabel', { count: updatedEventCount })
                  : undefined,
                children: <>
                  {!!updatedEventCount && <Badge
                    aria-hidden="true"
                    className={styles.badge}
                    count={updatedEventCount}
                  />}

                  <SoundNotificationsPlayer />
                </>,
              })}

              {canReadPatrols && renderTabLink(TAB_KEYS.PATROLS, PatrolIcon, t('patrolsLink'))}

              {shouldShowSubjectsTab && renderTabLink(TAB_KEYS.SUBJECTS, SubjectsIcon, t('subjectsLink'))}

              {hasGear && renderTabLink(TAB_KEYS.GEAR, MarkerFeedIcon, t('gearLink'))}

              {shouldShowLayersTab && renderTabLink(TAB_KEYS.LAYERS, LayersIcon, t('layersLink'))}

              {shouldShowOtusTab && renderTabLink(TAB_KEYS.OTUS, OtusIcon, t('otusLink'), {
                ariaLabel: otusUnreadThreadCount
                  ? t('otusLinkWithUnreadLabel', { count: otusUnreadThreadCount })
                  : undefined,
                children: !!otusUnreadThreadCount && <Badge
                  aria-hidden="true"
                  className={styles.badge}
                  count={otusUnreadThreadCount}
                />,
                id: otusLinkId,
                // On small layouts the menu covers Atlas, so the link shows it.
                onClick: isOtusTabActive && isMediumLayoutOrLarger ? onActiveOtusLinkClick : undefined,
              })}

              {renderTabLink(TAB_KEYS.SETTINGS, GearIcon, t('settingsLink'))}
            </ul>
          </nav>

          <GlobalMenu className={styles.globalMenu} inert={!isNavigationMenuExpanded} />
        </div>
      </div>

      {/* Outside the menu, whose overflow would clip it. */}
      {shouldShowOtusTab && !isOtusTipSeen && <div ref={setOtusTipContainer} />}

      {!!otusTipContainer && !isOtusTipSeen && <FeatureTip
        container={otusTipContainer}
        doneButtonLabel={t('otusTip.tryItButtonLabel')}
        hasPointer={isMediumLayoutOrLarger}
        onClose={markOtusTipSeen}
        onDone={openOtusFromTip}
        placement="right-start"
        show={shouldShowOtusTip}
        steps={[{
          badge: t('otusTip.badgeLabel'),
          badgePlacement: 'inline',
          body: t('otusTip.bodyMessage'),
          media: <OtusTipAnimation
            agentMessage={t('otusTip.animationAgentMessage')}
            label={t('otusTip.animationLabel')}
            userMessage={t('otusTip.animationUserMessage')}
          />,
          onMediaClick: openOtusFromTip,
          title: t('otusTip.title'),
        }]}
        target={isMediumLayoutOrLarger ? getOtusLink : getNavigationMenuButton}
      />}

      <div
        className={`${styles.tabsContainer} ${isSideBarOpen ? 'open' : ''} `
          + (isFeedDisplayed && isTableView ? styles.tableView : '')}
        inert={isNavigationMenuExpanded && !isMediumLayoutOrLarger}
      >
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
              onFocusInputRequestEnd={onFocusOtusInputRequestEnd}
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
    </div>
  </>;
};

export default memo(SideBar);
