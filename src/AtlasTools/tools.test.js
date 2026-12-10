import { createHash } from 'crypto';

import toolsDocument from './tools.json';

const SCHEMA_FINGERPRINTS_BY_VERSION = {
  2: '3f14cf69e89b5c705c90a6b1042b3359223f00c3ab528707781dcb8674a83dfd',
};

const sortKeys = (value) => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
  }

  return value;
};

const calcSchemaFingerprint = (tools) => createHash('sha256')
  .update(JSON.stringify(sortKeys(tools.map((tool) => ({ inputSchema: tool.inputSchema, name: tool.name })))))
  .digest('hex');

describe('AtlasTools - tools', () => {
  test('raises its version whenever a tool or its schema changes', () => {
    expect(calcSchemaFingerprint(toolsDocument.tools)).toBe(SCHEMA_FINGERPRINTS_BY_VERSION[toolsDocument.version]);
  });

  test('tells a changed schema from the one its version was recorded for', () => {
    const changedTools = toolsDocument.tools.map((tool, index) => index === 0
      ? { ...tool, inputSchema: { ...tool.inputSchema, required: ['another'] } }
      : tool);

    expect(calcSchemaFingerprint(changedTools)).not.toBe(calcSchemaFingerprint(toolsDocument.tools));
  });
});
