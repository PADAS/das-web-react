import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';

import { ATLAS_TOOLS, LOG_PREFIX } from '../constants';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';

const getModelContext = () => document.modelContext ?? navigator.modelContext;

const isDuplicateError = (error) => error?.name === 'InvalidStateError';

// registerTool and unregisterTool may return a promise, or throw.
const callSafely = async (description, call) => {
  try {
    await call();

    return true;
  } catch (error) {
    console.warn(`${LOG_PREFIX} WebMCP could not ${description}`, error);

    return false;
  }
};

// Older browsers unregister by name rather than by the registration signal.
const useWebMcpTools = (callTool) => {
  const isWebMcpEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.WEBMCP]);

  const callToolRef = useRef(callTool);

  useEffect(() => {
    callToolRef.current = callTool;
  });

  useEffect(() => {
    const modelContext = getModelContext();

    if (isWebMcpEnabled && typeof modelContext?.registerTool === 'function') {
      const canUnregister = typeof modelContext.unregisterTool === 'function';
      const controller = new AbortController();
      const registeredNames = new Set();
      let hasWarnedOfDuplicates = false;

      const unregisterTool = (name) => {
        registeredNames.delete(name);
        callSafely(`unregister ${name}`, () => modelContext.unregisterTool(name));
      };

      const onRegistered = (name) => {
        registeredNames.add(name);

        // Unmounted while registering, after the unregistering.
        if (controller.signal.aborted && canUnregister) unregisterTool(name);
      };

      const registerTool = async (tool) => {
        const register = () => modelContext.registerTool(
          {
            // The draft's ToolAnnotations define only readOnlyHint.
            annotations: { readOnlyHint: tool.annotations?.readOnlyHint ?? false },
            description: tool.description,
            // The agent's cancellation stops the call as Atlas's does.
            execute: (args, client) => callToolRef.current(tool.name, args, { signal: client?.signal }),
            inputSchema: tool.inputSchema,
            name: tool.name,
            title: tool.title,
          },
          { signal: controller.signal }
        );

        let isRegistered = false;
        let isDuplicate = false;
        try {
          await register();

          isRegistered = true;
        } catch (error) {
          isDuplicate = isDuplicateError(error);
          if (!isDuplicate) console.warn(`${LOG_PREFIX} WebMCP could not register ${tool.name}`, error);
        }

        // An earlier mount that could not unregister left its tool behind.
        if (isDuplicate && canUnregister) {
          isRegistered = await callSafely(`register ${tool.name}`, async () => {
            await modelContext.unregisterTool(tool.name);
            await register();
          });
        } else if (isDuplicate && !hasWarnedOfDuplicates) {
          hasWarnedOfDuplicates = true;
          console.warn(`${LOG_PREFIX} WebMCP already has the tools from before, and cannot replace them`);
        }

        if (isRegistered) onRegistered(tool.name);
      };

      ATLAS_TOOLS.forEach(registerTool);

      return () => {
        controller.abort();

        if (canUnregister) [...registeredNames].forEach(unregisterTool);
      };
    }
  }, [isWebMcpEnabled]);
};

export default useWebMcpTools;
