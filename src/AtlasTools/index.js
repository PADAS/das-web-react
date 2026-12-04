import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router';
import { useStore } from 'react-redux';

import { ATLAS_STEP_TIMEOUT_MS, ATLAS_TOOL_NAMES, LOG_PREFIX, TOOL_STATUSES } from './utils/constants';
import { BREAKPOINTS } from '../constants';
import createToolContext from './utils/createToolContext';
import StepAbortedError from './utils/StepAbortedError';
import toolResult from './utils/toolResult';
// Without index, the bundler and Jest resolve tools.json instead.
import TOOLS_BY_NAME from './tools/index';
import UnknownToolError from './utils/UnknownToolError';
import useCameraHistory from './utils/useCameraHistory';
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
const SUPERSEDED_TEXT = 'Skipped, as a newer Atlas reply arrived.';
const TIMEOUT_TEXT = `Moved on, as the call did not finish within ${ATLAS_STEP_TIMEOUT_MS / 1000} seconds.`;

export const AtlasToolsContext = createContext(null);

const isOfOlderBatch = (call, batch) => call.batch !== undefined && call.batch !== batch;

// Tools await routes and data, so calls run one at a time; a newer batch,
// one Atlas reply, drops the calls of older ones.
const AtlasToolsProvider = ({ children }) => {
  const location = useLocation();
  const store = useStore();

  const cameraHistory = useCameraHistory();
  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);
  const jumpToLocation = useJumpToLocation();
  const navigate = useNavigate();
  const patrolsPermissions = usePatrolsPermissions();
  useJumpToCameraOnHistoryPop();

  const map = useContext(MapContext);
  const navigationContext = useContext(NavigationContext);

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
      console.warn(`${LOG_PREFIX} ${call.name}: moving on after ${ATLAS_STEP_TIMEOUT_MS} ms without finishing`);

      stop(toolResult(TIMEOUT_TEXT, TOOL_STATUSES.TIMEOUT));
    }, ATLAS_STEP_TIMEOUT_MS);

    try {
      call.onStart?.();
    } catch (error) {
      console.warn(`${LOG_PREFIX} ${call.name}: could not report its start`, error);
    }

    (async () => {
      const context = createToolContext({
        batch: call.batch,
        cameraHistory,
        getEnvironment: () => environmentRef.current,
        name: call.name,
        signal: controller.signal,
        store,
      });

      try {
        finish(await TOOLS_BY_NAME[call.name](call.params, context));
      } catch (error) {
        if (error instanceof StepAbortedError) {
          console.warn(`${LOG_PREFIX} ${call.name}: stopped, the call was given up on`);

          finish(toolResult(CANCELLED_TEXT, TOOL_STATUSES.CANCELLED));
        } else {
          console.warn(`${LOG_PREFIX} ${call.name}: failed`, error);

          finish(toolResult(`Failed: ${error?.message ?? String(error)}`, TOOL_STATUSES.FAILED));
        }
      }
    })();
  }), [cameraHistory, store]);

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

  const callTool = useCallback(async (name, args, { batch, onStart, signal } = {}) => {
    if (!ATLAS_TOOL_NAMES.includes(name)) throw new UnknownToolError(name);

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
      const call = { batch, name, onStart, params: validation.params };
      const onAbort = () => dropCall(call, toolResult(CANCELLED_TEXT, TOOL_STATUSES.CANCELLED));

      call.resolve = (result) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(result);
      };

      signal?.addEventListener('abort', onAbort, { once: true });
      waitingCallsRef.current.push(call);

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
