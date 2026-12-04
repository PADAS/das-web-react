import { JSON_RPC_ERROR_CODES } from '../constants';

import UnknownToolError from './';

describe('AtlasTools - utils - UnknownToolError', () => {
  test('carries the invalid params JSON-RPC code and names the tool', () => {
    const error = new UnknownToolError('open-record');

    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe(JSON_RPC_ERROR_CODES.INVALID_PARAMS);
    expect(error.message).toBe('Unknown tool: open-record');
    expect(error.name).toBe('UnknownToolError');
  });
});
