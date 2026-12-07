import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate as useRouterNavigate } from 'react-router';
import { useStore } from 'react-redux';

import {
  ATLAS_TOOLS_BY_NAME,
  LOG_PREFIX,
  TOOL_CALL_TIMEOUT_MS,
  TOOL_NAMES_NEEDING_MAP,
  TOOL_STATUSES,
} from './utils/constants';
import { BREAKPOINTS, REACT_APP_ROUTE_PREFIX } from '../constants';
import CallAbortedError from './utils/CallAbortedError';
import createCameraHistory from './utils/createCameraHistory';
import createToolContext from './utils/createToolContext';
import HANDLERS_BY_TOOL_NAME from './handlers';
import toolResult from './utils/toolResult';
import UnknownToolError from './utils/UnknownToolError';
import useJumpToCameraOnHistoryPop from './utils/useJumpToCameraOnHistoryPop';
import useJumpToLocation from '../hooks/useJumpToLocation';
import { useMatchMedia } from '../hooks';
import useNavigate from '../hooks/useNavigate';
import { usePatrolsPermissions } from '../hooks/usePermissions';
import useWebMcpTools from './utils/useWebMcpTools';
import validateToolCall from './utils/validateToolCall';

import { MapContext } from '../MapContext';
import { NavigationContext } from '../NavigationContextProvider';

const CANCELLED_TEXT = 'Cancelled, so nothing more changed.';
const MAP_MISSING_REASON = 'the map is not available, as it has not loaded yet or this browser cannot draw it';
const SUPERSEDED_TEXT = 'Skipped, as a newer Atlas reply arrived.';
const TIMEOUT_TEXT = `Moved on, as the call did not finish within ${TOOL_CALL_TIMEOUT_MS / 1000} seconds.`;

// Without the trailing slash, so it stops where the app's own paths start.
const ROUTE_PREFIX_PATH = (REACT_APP_ROUTE_PREFIX ?? '/').replace(/\/$/, '');

export const AtlasToolsContext = createContext(null);

// The browser's current entry, as BrowserRouter stores it, which the app's
// location matches only once a transition renders it.
export const readBrowserHistoryEntry = () => ({
  hash: window.location.hash,
  key: window.history.state?.key ?? 'default',
  pathname: window.location.pathname.slice(ROUTE_PREFIX_PATH.length) || '/',
  search: window.location.search,
  state: window.history.state?.usr ?? null,
});

const isOfOlderBatch = (call, batch) => call.batch !== undefined && call.batch !== batch;

// Reported without letting a failing listener stop the call.
const reportProgress = (call, progress, message) => {
  try {
    call.onProgress?.(progress, message);
  } catch (error) {
    console.warn(`${LOG_PREFIX} ${call.name}: could not report its progress`, error);
  }
};

// Tools await routes and data, so calls run one at a time. A newer Atlas reply
// drops the calls of older ones, and goes ahead of calls waiting from WebMCP.
const AtlasToolsProvider = ({ children }) => {
  const location = useLocation();
  const routerNavigate = useRouterNavigate();
  const store = useStore();

  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);
  const jumpToLocation = useJumpToLocation();
  const navigate = useNavigate();
  const patrolsPermissions = usePatrolsPermissions();
  useJumpToCameraOnHistoryPop();

  const map = useContext(MapContext);
  const navigationContext = useContext(NavigationContext);

  const cameraHistoryRef = useRef(null);
  const currentBatchRef = useRef(null);
  // Tools await routes and data, so they read the values of the latest render.
  const environmentRef = useRef({});
  const isRunningRef = useRef(false);
  const isUnmountedRef = useRef(false);
  const runningCallRef = useRef(null);
  const waitingCallsRef = useRef([]);

  const runCall = useCallback((call) => new Promise((resolve) => {
    const controller = new AbortController();
    let isFinished = false;
    let timeoutId;

    const finish = (result) => {
      if (!isFinished) {
        isFinished = true;
        clearTimeout(timeoutId);
        if (runningCallRef.current?.call === call) runningCallRef.current = null;
        resolve(result);
      }
    };

    const stop = (result) => {
      controller.abort();
      finish(result);
    };

    runningCallRef.current = { call, stop };

    timeoutId = setTimeout(() => {
      console.warn(`${LOG_PREFIX} ${call.name}: moving on after ${TOOL_CALL_TIMEOUT_MS} ms without finishing`);

      stop(toolResult(TIMEOUT_TEXT, TOOL_STATUSES.TIMEOUT));
    }, TOOL_CALL_TIMEOUT_MS);

    reportProgress(call, 1, 'started');

    (async () => {
      cameraHistoryRef.current ??= createCameraHistory(() => environmentRef.current);
      const context = createToolContext({
        batch: call.batch,
        cameraHistory: cameraHistoryRef.current,
        getEnvironment: () => environmentRef.current,
        name: call.name,
        signal: controller.signal,
        store,
      });

      try {
        // Refused before the tool runs, which would otherwise fail midway with
        // its earlier changes made.
        finish(TOOL_NAMES_NEEDING_MAP.has(call.name) && !context.getEnvironment().map
          ? context.refuse(MAP_MISSING_REASON)
          : await HANDLERS_BY_TOOL_NAME[call.name](call.params, context));
      } catch (error) {
        if (error instanceof CallAbortedError) {
          console.warn(`${LOG_PREFIX} ${call.name}: stopped, the call was given up on`);

          finish(toolResult(CANCELLED_TEXT, TOOL_STATUSES.CANCELLED));
        } else {
          console.warn(`${LOG_PREFIX} ${call.name}: failed`, error);

          finish(toolResult(`Failed: ${error?.message ?? String(error)}`, TOOL_STATUSES.FAILED));
        }
      }
    })();
  }), [store]);

  const runWaitingCalls = useCallback(async () => {
    if (!isRunningRef.current) {
      isRunningRef.current = true;

      try {
        while (waitingCallsRef.current.length && !isUnmountedRef.current) {
          const call = waitingCallsRef.current.shift();

          call.resolve(await runCall(call));
        }
      } finally {
        isRunningRef.current = false;
      }
    }
  }, [runCall]);

  const dropCall = useCallback((call, result) => {
    if (runningCallRef.current?.call === call) {
      runningCallRef.current.stop(result);
    } else if (waitingCallsRef.current.includes(call)) {
      waitingCallsRef.current = waitingCallsRef.current.filter((waitingCall) => waitingCall !== call);
      call.resolve(result);
    }
  }, []);

  const callTool = useCallback(async (name, args, options = {}) => {
    const batch = options.batch;
    const signal = options.signal;
    if (!ATLAS_TOOLS_BY_NAME[name]) throw new UnknownToolError(name);

    const validation = validateToolCall(name, args ?? {});
    if (!validation.isValid) {
      console.warn(`${LOG_PREFIX} ${name}: ${validation.message}`);

      return toolResult(validation.message, TOOL_STATUSES.INVALID);
    }

    if (isUnmountedRef.current || signal?.aborted) return toolResult(CANCELLED_TEXT, TOOL_STATUSES.CANCELLED);

    if (batch !== undefined && batch !== currentBatchRef.current) {
      currentBatchRef.current = batch;

      [runningCallRef.current?.call, ...waitingCallsRef.current]
        .filter((call) => call && isOfOlderBatch(call, batch))
        .forEach((call) => {
          console.warn(`${LOG_PREFIX} ${call.name}: dropped, a newer Atlas reply arrived`);

          dropCall(call, toolResult(SUPERSEDED_TEXT, TOOL_STATUSES.SUPERSEDED));
        });
    }

    return new Promise((resolve) => {
      const call = { batch, name, onProgress: options.onProgress, params: validation.params };
      const onAbort = () => dropCall(call, toolResult(CANCELLED_TEXT, TOOL_STATUSES.CANCELLED));

      call.resolve = (result) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(result);
      };

      signal?.addEventListener('abort', onAbort, { once: true });

      const firstUnbatchedIndex = waitingCallsRef.current.findIndex((waitingCall) => waitingCall.batch === undefined);
      if (batch !== undefined && firstUnbatchedIndex !== -1) {
        waitingCallsRef.current.splice(firstUnbatchedIndex, 0, call);
      } else {
        waitingCallsRef.current.push(call);
      }
      reportProgress(call, 0, 'queued');

      runWaitingCalls();
    });
  }, [dropCall, runWaitingCalls]);

  useWebMcpTools(callTool);

  useEffect(() => {
    environmentRef.current = {
      canReadPatrols: patrolsPermissions.hasPatrolsReadPermission,
      isMediumLayoutOrLarger,
      isNavigationBlocked: navigationContext.isNavigationBlocked,
      jumpToLocation,
      location,
      map,
      navigate,
      readHistoryEntry: readBrowserHistoryEntry,
      routerNavigate,
      setNavigationData: navigationContext.setNavigationData,
    };
  });

  // Nothing is left waiting on tools that went away with the provider.
  useEffect(() => {
    isUnmountedRef.current = false;

    return () => {
      isUnmountedRef.current = true;

      [runningCallRef.current?.call, ...waitingCallsRef.current]
        .filter(Boolean)
        .forEach((call) => dropCall(call, toolResult(CANCELLED_TEXT, TOOL_STATUSES.CANCELLED)));
    };
  }, [dropCall]);

  const value = useMemo(() => ({ callTool }), [callTool]);

  return <AtlasToolsContext.Provider value={value}>
    {children}
  </AtlasToolsContext.Provider>;
};

export default AtlasToolsProvider;
