import { useCallback, useContext, useEffect, useMemo, useRef } from 'react';

import createPostMessageTransport from '../createPostMessageTransport';
import { LOG_PREFIX } from '../constants';

import { AtlasToolsContext } from '../../';

// Only the Atlas tab needs the MCP SDK, so it stays out of the main bundle.
const loadCreateMcpServer = () => import('../createMcpServer');

const useAtlasMcpServer = () => {
  const atlasTools = useContext(AtlasToolsContext);

  const serverRef = useRef(null);
  const sessionCountRef = useRef(0);

  const closeMcpSession = useCallback(() => {
    sessionCountRef.current += 1;

    const server = serverRef.current;
    serverRef.current = null;
    server?.close().catch((error) => console.warn(`${LOG_PREFIX} could not close the MCP session`, error));
  }, []);

  const openMcpSession = useCallback(async (origin, targetWindow) => {
    closeMcpSession();
    const sessionCount = sessionCountRef.current;

    try {
      const createMcpServer = (await loadCreateMcpServer()).default;
      if (sessionCount !== sessionCountRef.current) return false;

      const server = createMcpServer(atlasTools.callTool);
      await server.connect(createPostMessageTransport(origin, targetWindow));

      if (sessionCount !== sessionCountRef.current) {
        await server.close();

        return false;
      }

      serverRef.current = server;

      return true;
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not serve the tools over MCP`, error);

      return false;
    }
  }, [atlasTools, closeMcpSession]);

  // Started alongside the Atlas token request, so connecting waits for neither
  // in turn; opening the session reports a chunk that failed to load.
  const preloadMcpServer = useCallback(() => {
    loadCreateMcpServer().catch(() => {});
  }, []);

  useEffect(() => closeMcpSession, [closeMcpSession]);

  return useMemo(
    () => ({ closeMcpSession, openMcpSession, preloadMcpServer }),
    [closeMcpSession, openMcpSession, preloadMcpServer]
  );
};

export default useAtlasMcpServer;
