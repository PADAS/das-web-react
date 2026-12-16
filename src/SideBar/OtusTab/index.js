import { memo, useCallback, useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ATLAS_TOKEN_SESSION_EXPIRING_ERROR_CODE, fetchAtlasToken } from '../../ducks/atlas-token';
import { ATLAS_TOOL_NAMES, ATLAS_TOOLS_VERSION } from '../../AtlasTools/utils/constants';
import { BREAKPOINTS, CLIENT_BUILD_VERSION, DAS_HOST, SIDEBAR_WIDTH_PIXELS } from '../../constants';
import { calcMaxOtusTabWidth, clampOtusTabWidth } from '../../utils/otus';
import { clearAuth } from '../../ducks/auth';
import { selectOtusTabWidth } from '../../selectors/otus';
import { updateUserPreferences } from '../../ducks/user-preferences';
import useAtlasMcpServer from '../../AtlasTools/utils/useAtlasMcpServer';
import { useMatchMedia } from '../../hooks';
import useNavigate from '../../hooks/useNavigate';

import DetailViewLoader from '../DetailViewLoader';
import Header from './Header';
import OtusTabSkeleton from './Skeleton';

import * as styles from './styles.module.scss';

const KEYBOARD_RESIZE_STEP_PIXELS = 16;

export const OTUS_COMMANDS = { FOCUS_INPUT: 'focus-input', NEW_THREAD: 'new-thread', TOGGLE_THREADS: 'toggle-threads' };
export const OTUS_MESSAGE_TYPES = {
  BOOTING: 'otus:booting',
  COMMAND: 'otus:command',
  CONNECT: 'otus:connect',
  READY: 'otus:ready',
  REPLY: 'otus:reply',
  THREADS: 'otus:threads',
};
// Longer than the 8 seconds Otus itself waits for the token.
export const OTUS_READY_TIMEOUT_MS = 10_000;

// The tools this client offers, so Atlas need not list them before connecting.
const ATLAS_TOOLS_SUMMARY = { names: ATLAS_TOOL_NAMES, version: ATLAS_TOOLS_VERSION };

const WIDTH_BY_RESIZE_KEY = {
  ArrowLeft: (width) => width - KEYBOARD_RESIZE_STEP_PIXELS,
  ArrowRight: (width) => width + KEYBOARD_RESIZE_STEP_PIXELS,
  End: (width, isNavigationMenuExpanded) => calcMaxOtusTabWidth(isNavigationMenuExpanded),
  Home: () => SIDEBAR_WIDTH_PIXELS,
};

const OtusTab = ({ isActive, onFocusInputRequestEnd, onReply, shouldFocusInput = false, url }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.otusTab' });

  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);
  const navigate = useNavigate();
  const atlasMcpServer = useAtlasMcpServer();

  const isNavigationMenuExpanded = useSelector((state) => state.view.sideBar.isNavigationMenuExpanded);
  const otusTabWidth = useSelector(selectOtusTabWidth);

  const frameWrapperRef = useRef(null);
  const iframeRef = useRef(null);
  const panelLeftRef = useRef(null);

  const panelId = useId();
  const titleId = useId();

  const [bootingFrameKey, setBootingFrameKey] = useState(null);
  const [connectedFrameKey, setConnectedFrameKey] = useState(null);
  const [failedFrameKey, setFailedFrameKey] = useState(null);
  const [frameReloadCount, setFrameReloadCount] = useState(0);
  const [hasBeenActivated, setHasBeenActivated] = useState(isActive);
  const [loadedFrameKey, setLoadedFrameKey] = useState(null);
  const [recentOpenFrameKey, setRecentOpenFrameKey] = useState(null);
  const [sessionExpiringFrameKey, setSessionExpiringFrameKey] = useState(null);
  const [widthWhileResizing, setWidthWhileResizing] = useState(null);

  // The frame boots a per-user sandbox, so it waits for the first visit.
  if (isActive && !hasBeenActivated) setHasBeenActivated(true);

  // The handle unmounts without a pointer up when the layout narrows mid-drag.
  if (!isMediumLayoutOrLarger && widthWhileResizing !== null) setWidthWhileResizing(null);

  const isResizing = widthWhileResizing !== null;
  const width = widthWhileResizing ?? otusTabWidth;

  const embedUrl = new URL(url);
  embedUrl.searchParams.set('embed', '1');
  embedUrl.searchParams.set('titlebar', '0');

  const frameKey = `${frameReloadCount}-${embedUrl.href}`;
  const isLoading = loadedFrameKey !== frameKey;
  // A reloaded frame starts with Recent closed, so only its own message counts.
  const isRecentOpen = recentOpenFrameKey === frameKey;
  // While Atlas's sandbox starts, a new conversation has no session to use.
  const isBooting = bootingFrameKey === frameKey;
  const isSessionExpiring = sessionExpiringFrameKey === frameKey;
  // A frame Otus refuses still fires load, so only a connection proves it.
  const isWaitingForConnection = !isLoading && connectedFrameKey !== frameKey;
  const otusOrigin = embedUrl.origin;
  // A late connection still clears the error, as the frame stays mounted.
  const shouldShowConnectionError = isWaitingForConnection && failedFrameKey === frameKey;
  const shouldShowLoadError = shouldShowConnectionError && !isSessionExpiring;
  const shouldShowLogInPrompt = shouldShowConnectionError && isSessionExpiring;

  const postCommand = useCallback((command) => {
    iframeRef.current?.contentWindow?.postMessage({ command, type: OTUS_MESSAGE_TYPES.COMMAND }, otusOrigin);
  }, [otusOrigin]);

  // The retry button unmounts, so focus moves to the wrapper that outlives it.
  const onClickRetryButton = () => {
    frameWrapperRef.current.focus();

    setFrameReloadCount((reloadCount) => reloadCount + 1);
  };

  // Without a token, the app's guard sends the user to log in and back here.
  const onClickLogInButton = () => dispatch(clearAuth());

  const onClose = useCallback(() => navigate('/'), [navigate]);

  const onKeyDownResizeHandle = (event) => {
    const calcWidth = WIDTH_BY_RESIZE_KEY[event.key];

    if (calcWidth) {
      event.preventDefault();

      dispatch(updateUserPreferences({
        otusTabWidth: clampOtusTabWidth(calcWidth(width, isNavigationMenuExpanded), isNavigationMenuExpanded),
      }));
    }
  };

  const onNewConversation = useCallback(() => postCommand(OTUS_COMMANDS.NEW_THREAD), [postCommand]);

  // The cross-origin frame swallows the drag as soon as the pointer reaches it,
  // so the handle captures the pointer and the frame stops taking events.
  const onPointerDownResizeHandle = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    // Measured from the panel's edge, since the expanded menu moves the panel.
    panelLeftRef.current = event.currentTarget.parentElement.getBoundingClientRect().left;

    setWidthWhileResizing(width);
  };

  const onPointerMoveResizeHandle = (event) => {
    if (isResizing) {
      setWidthWhileResizing(clampOtusTabWidth(event.clientX - panelLeftRef.current, isNavigationMenuExpanded));
    }
  };

  // The width is only stored once the drag ends, since it is persisted.
  const onPointerUpResizeHandle = () => {
    if (isResizing) {
      dispatch(updateUserPreferences({ otusTabWidth: widthWhileResizing }));

      setWidthWhileResizing(null);
    }
  };

  const onRevertResize = () => setWidthWhileResizing(null);

  const onToggleRecent = useCallback(() => postCommand(OTUS_COMMANDS.TOGGLE_THREADS), [postCommand]);

  const onReplyMessage = useEffectEvent((threadId) => onReply(threadId));

  const endFocusInputRequest = useEffectEvent(() => onFocusInputRequestEnd?.());

  useEffect(() => {
    let latestAtlasTokenRequest = null;

    const connect = async () => {
      atlasMcpServer.preloadMcpServer();
      const atlasTokenRequest = dispatch(fetchAtlasToken());
      latestAtlasTokenRequest = atlasTokenRequest;

      let atlasToken = null;
      let isSessionExpiringError = false;

      try {
        atlasToken = await atlasTokenRequest;
      } catch (error) {
        // The duck already logs a failed request.
        isSessionExpiringError = error.response?.data?.code === ATLAS_TOKEN_SESSION_EXPIRING_ERROR_CODE;
      }

      // The tools are served before Otus hears of them, as it may call at once.
      const isMcpSessionOpen = atlasTokenRequest === latestAtlasTokenRequest
        && !!atlasToken?.token
        && await atlasMcpServer.openMcpSession(otusOrigin, iframeRef.current?.contentWindow);

      // A newer ready message, a reload or an unmount makes this result stale.
      if (atlasTokenRequest === latestAtlasTokenRequest) {
        if (atlasToken?.token) {
          iframeRef.current?.contentWindow?.postMessage(
            {
              // Without a session, Atlas cannot drive this client.
              ...(isMcpSessionOpen && { atlas_tools: ATLAS_TOOLS_SUMMARY }),
              // So Atlas offers to drive only what this build can do.
              client_version: CLIENT_BUILD_VERSION,
              expires_at: atlasToken.expiresAt,
              site_url: DAS_HOST,
              token: atlasToken.token,
              type: OTUS_MESSAGE_TYPES.CONNECT,
            },
            otusOrigin
          );

          setConnectedFrameKey(frameKey);
          setSessionExpiringFrameKey(null);
        } else {
          setConnectedFrameKey(null);
          setFailedFrameKey(frameKey);

          // Only an Atlas token clears the prompt, as retrying cannot renew the session.
          if (isSessionExpiringError) setSessionExpiringFrameKey(frameKey);
        }
      }
    };

    const onMessage = (event) => {
      if (event.origin === otusOrigin && event.source === iframeRef.current?.contentWindow) {
        if (event.data?.type === OTUS_MESSAGE_TYPES.READY) connect();

        if (event.data?.type === OTUS_MESSAGE_TYPES.BOOTING) {
          setBootingFrameKey(event.data.booting === true ? frameKey : null);
        }

        if (event.data?.type === OTUS_MESSAGE_TYPES.REPLY && typeof event.data.thread_id === 'string') {
          onReplyMessage(event.data.thread_id);
        }

        if (event.data?.type === OTUS_MESSAGE_TYPES.THREADS) {
          setRecentOpenFrameKey(event.data.open === true ? frameKey : null);
        }
      }
    };

    // Otus repeats its ready message after each reload, so we keep listening.
    window.addEventListener('message', onMessage);

    return () => {
      latestAtlasTokenRequest = null;

      window.removeEventListener('message', onMessage);
      atlasMcpServer.closeMcpSession();
    };
  }, [atlasMcpServer, dispatch, frameKey, otusOrigin]);

  useEffect(() => {
    if (isActive && shouldFocusInput) frameWrapperRef.current?.focus();
  }, [isActive, shouldFocusInput]);

  // A cross-origin frame cannot take focus from its parent, so it is focused
  // first, unless the user moved focus out of the panel while Otus connected.
  useEffect(() => {
    if (isActive && shouldFocusInput && connectedFrameKey === frameKey) {
      if (frameWrapperRef.current?.contains(document.activeElement)) {
        iframeRef.current?.focus();
        postCommand(OTUS_COMMANDS.FOCUS_INPUT);
      }

      endFocusInputRequest();
    }
  }, [connectedFrameKey, frameKey, isActive, postCommand, shouldFocusInput]);

  useEffect(() => {
    if (!isActive) endFocusInputRequest();
  }, [isActive]);

  useEffect(() => {
    if (isWaitingForConnection) {
      const timeoutId = setTimeout(() => setFailedFrameKey(frameKey), OTUS_READY_TIMEOUT_MS);

      return () => clearTimeout(timeoutId);
    }
  }, [frameKey, isWaitingForConnection]);

  return <section
    aria-labelledby={titleId}
    className={`${styles.otusTab} ${isActive ? styles.active : ''} ${isResizing ? styles.resizing : ''}`}
    id={panelId}
    style={isMediumLayoutOrLarger ? { width } : undefined}
    >
    <Header
      isBooting={isBooting}
      isRecentOpen={isRecentOpen}
      onClose={onClose}
      onNewConversation={onNewConversation}
      onToggleRecent={onToggleRecent}
      titleId={titleId}
    />

    {hasBeenActivated && <div
      className={styles.frameWrapper}
      data-testid="otusTab-frameWrapper"
      ref={frameWrapperRef}
      tabIndex={-1}
      >
      {shouldShowLoadError && <div className={styles.connectionError} role="alert">
        <p>{t('loadErrorMessage')}</p>

        <button className={styles.connectionErrorButton} onClick={onClickRetryButton} type="button">
          {t('retryButtonLabel')}
        </button>
      </div>}

      {shouldShowLogInPrompt && <div className={styles.connectionError} role="alert">
        <p>{t('sessionExpiringMessage')}</p>

        <button className={styles.connectionErrorButton} onClick={onClickLogInButton} type="button">
          {t('logInButtonLabel')}
        </button>
      </div>}

      {/* The panel stays mounted once opened, but is hidden while inactive. */}
      {isActive && isLoading && <DetailViewLoader className={styles.loader} label={t('loadingMessage')}>
        <OtusTabSkeleton />
      </DetailViewLoader>}

      <iframe
        allow="clipboard-write"
        className={styles.frame}
        hidden={shouldShowConnectionError}
        key={frameKey}
        onLoad={() => setLoadedFrameKey(frameKey)}
        ref={iframeRef}
        sandbox="allow-downloads allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts"
        src={embedUrl.href}
        title={t('iframeTitle')}
      />
    </div>}

    {isMediumLayoutOrLarger && <div
      aria-controls={panelId}
      aria-label={t('resizeHandleLabel')}
      aria-orientation="vertical"
      aria-valuemax={calcMaxOtusTabWidth(isNavigationMenuExpanded)}
      aria-valuemin={SIDEBAR_WIDTH_PIXELS}
      aria-valuenow={width}
      className={styles.resizeHandle}
      onKeyDown={onKeyDownResizeHandle}
      onLostPointerCapture={onRevertResize}
      onPointerCancel={onRevertResize}
      onPointerDown={onPointerDownResizeHandle}
      onPointerMove={onPointerMoveResizeHandle}
      onPointerUp={onPointerUpResizeHandle}
      role="separator"
      tabIndex={0}
    />}
  </section>;
};

export default memo(OtusTab);
