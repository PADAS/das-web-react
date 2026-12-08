import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import {
  ATLAS_TOOLS,
  ATLAS_TOOLS_VERSION,
  BATCH_META_KEY,
  CONTRACT_VERSION_META_KEY,
  JSON_RPC_ERROR_CODES,
} from '../constants';
import toolResult from '../toolResult';
import UnknownToolError from '../UnknownToolError';

import createMcpServer from './';

describe('AtlasTools - utils - createMcpServer', () => {
  let callTool, client, server;
  beforeEach(async () => {
    callTool = jest.fn(async () => toolResult('Moved the map.'));

    server = createMcpServer(callTool);
    client = new Client({ name: 'otus', version: '1.0.0' });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
  });

  afterEach(async () => {
    await client.close();
  });

  test('introduces itself during initialization', () => {
    expect(client.getServerVersion())
      .toEqual(expect.objectContaining({ name: 'earthranger-web', title: 'EarthRanger' }));
    expect(client.getServerCapabilities()).toEqual(expect.objectContaining({ tools: {} }));
  });

  test('lists the tools with the contract version', async () => {
    const result = await client.listTools();

    expect(result._meta).toEqual({ [CONTRACT_VERSION_META_KEY]: ATLAS_TOOLS_VERSION });
    expect(result.tools.map((tool) => tool.name)).toEqual(ATLAS_TOOLS.map((tool) => tool.name));
  });

  test('calls the tool with its arguments and batch, and answers with its result', async () => {
    const result = await client.callTool({
      _meta: { [BATCH_META_KEY]: 'reply-1' },
      arguments: { coordinates: [36.8, -1.3] },
      name: 'jump-to',
    });

    expect(callTool).toHaveBeenCalledWith(
      'jump-to',
      { coordinates: [36.8, -1.3] },
      expect.objectContaining({ batch: 'reply-1', signal: expect.any(AbortSignal) })
    );
    expect(result).toEqual(toolResult('Moved the map.'));
  });

  test('answers a batch that is not a string with an invalid params error', async () => {
    await expect(client.callTool({ _meta: { [BATCH_META_KEY]: 7 }, arguments: {}, name: 'jump-to' }))
      .rejects.toMatchObject({ code: JSON_RPC_ERROR_CODES.INVALID_PARAMS });
    expect(callTool).not.toHaveBeenCalled();
  });

  test('answers malformed params with an invalid params error', async () => {
    await expect(client.request({ method: 'tools/call', params: { arguments: {} } }, { parse: (value) => value }))
      .rejects.toMatchObject({ code: JSON_RPC_ERROR_CODES.INVALID_PARAMS });
  });

  test('answers an unknown tool with an invalid params error', async () => {
    callTool.mockImplementation(async (name) => {
      throw new UnknownToolError(name);
    });

    await expect(client.callTool({ arguments: {}, name: 'open-record' }))
      .rejects.toMatchObject({
        code: JSON_RPC_ERROR_CODES.INVALID_PARAMS,
        message: expect.stringContaining('open-record'),
      });
  });

  test('reports a call\'s queueing and start as progress when the call asks for it', async () => {
    const onprogress = jest.fn();
    callTool.mockImplementation(async (name, args, options) => {
      options.onProgress(0, 'queued');
      options.onProgress(1, 'started');

      return toolResult('Moved the map.');
    });

    await client.callTool({ arguments: {}, name: 'jump-to' }, undefined, { onprogress });

    expect(onprogress.mock.calls.map((call) => [call[0].progress, call[0].message]))
      .toEqual([[0, 'queued'], [1, 'started']]);
  });

  test('reports no progress for a call that does not ask for it', async () => {
    let options;
    callTool.mockImplementation(async (name, args, callOptions) => {
      options = callOptions;

      return toolResult('Moved the map.');
    });

    await client.callTool({ arguments: {}, name: 'jump-to' });

    expect(options.onProgress).toBeUndefined();
  });

  test('aborts the call\'s signal when the client cancels it', async () => {
    let signal;
    callTool.mockImplementation((name, args, options) => new Promise(() => {
      signal = options.signal;
    }));
    const controller = new AbortController();

    const request = client.callTool({ arguments: {}, name: 'jump-to' }, undefined, { signal: controller.signal });
    await new Promise((resolve) => setTimeout(resolve));
    controller.abort();

    await expect(request).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve));
    expect(signal.aborted).toBe(true);
  });
});
