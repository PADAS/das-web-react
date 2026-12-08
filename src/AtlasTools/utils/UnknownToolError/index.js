import { JSON_RPC_ERROR_CODES } from '../constants';

// The MCP server answers it with its code, as a JSON-RPC error.
class UnknownToolError extends Error {
  constructor(name) {
    super(`Unknown tool: ${name}`);

    this.code = JSON_RPC_ERROR_CODES.INVALID_PARAMS;
    this.name = 'UnknownToolError';
  }
}

export default UnknownToolError;
