import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
  RequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';

import {
  ATLAS_TOOLS,
  ATLAS_TOOLS_VERSION,
  BATCH_META_KEY,
  CONTRACT_VERSION_META_KEY,
  LOG_PREFIX,
} from '../constants';
import { CLIENT_BUILD_VERSION } from '../../../constants';

// Parsed loosely here, so the server's own check of tools/call answers
// malformed params with -32602 rather than an internal error.
const LOOSE_CALL_TOOL_REQUEST_SCHEMA = RequestSchema.extend({ method: CallToolRequestSchema.shape.method });

const createMcpServer = (callTool) => {
  const server = new Server(
    { name: 'earthranger-web', title: 'EarthRanger', version: CLIENT_BUILD_VERSION },
    { capabilities: { tools: {} } }
  );

  server.onerror = (error) => console.warn(`${LOG_PREFIX} MCP server error`, error);

  server.setRequestHandler(ListToolsRequestSchema, () => ({
    _meta: { [CONTRACT_VERSION_META_KEY]: ATLAS_TOOLS_VERSION },
    tools: ATLAS_TOOLS,
  }));

  server.setRequestHandler(LOOSE_CALL_TOOL_REQUEST_SCHEMA, (request, extra) => {
    const batch = request.params._meta?.[BATCH_META_KEY];
    if (batch !== undefined && typeof batch !== 'string') {
      throw new McpError(ErrorCode.InvalidParams, `_meta.${BATCH_META_KEY} must be a string`);
    }

    // Told when a call is queued and when it starts, Atlas can tell waiting
    // from stuck.
    const progressToken = request.params._meta?.progressToken;
    const onProgress = progressToken !== undefined
      ? (progress, message) => extra.sendNotification({
        method: 'notifications/progress',
        params: { message, progress, progressToken },
      }).catch((error) => console.warn(`${LOG_PREFIX} could not report the progress of a call`, error))
      : undefined;

    return callTool(request.params.name, request.params.arguments, { batch, onProgress, signal: extra.signal });
  });

  return server;
};

export default createMcpServer;
