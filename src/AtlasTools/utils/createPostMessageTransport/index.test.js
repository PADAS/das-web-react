import { OTUS_MCP_MESSAGE_TYPE } from '../constants';

import createPostMessageTransport from './';

const ORIGIN = 'https://otus.example.org';

describe('AtlasTools - utils - createPostMessageTransport', () => {
  let onmessage, targetWindow, transport;
  beforeEach(async () => {
    onmessage = jest.fn();
    targetWindow = { postMessage: jest.fn() };

    transport = createPostMessageTransport({ origin: ORIGIN, targetWindow });
    transport.onmessage = onmessage;
    await transport.start();
  });

  afterEach(async () => {
    await transport.close();
  });

  const postFromFrame = ({ data, origin = ORIGIN, source = targetWindow }) => {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
  };

  test('passes on the frame\'s MCP messages without their envelope type', () => {
    postFromFrame({ data: { id: 1, jsonrpc: '2.0', method: 'tools/list', type: OTUS_MCP_MESSAGE_TYPE } });

    expect(onmessage).toHaveBeenCalledWith({ id: 1, jsonrpc: '2.0', method: 'tools/list' });
  });

  test('ignores messages from another origin, another window or of another type', () => {
    postFromFrame({ data: { id: 1, jsonrpc: '2.0', type: OTUS_MCP_MESSAGE_TYPE }, origin: 'https://evil.example.org' });
    postFromFrame({ data: { id: 1, jsonrpc: '2.0', type: OTUS_MCP_MESSAGE_TYPE }, source: window });
    postFromFrame({ data: { id: 1, jsonrpc: '2.0', type: 'otus:ready' } });

    expect(onmessage).not.toHaveBeenCalled();
  });

  test('sends messages to the frame\'s origin in the Otus envelope', async () => {
    await transport.send({ id: 1, jsonrpc: '2.0', result: {} });

    expect(targetWindow.postMessage)
      .toHaveBeenCalledWith({ id: 1, jsonrpc: '2.0', result: {}, type: OTUS_MCP_MESSAGE_TYPE }, ORIGIN);
  });

  test('stops sending and receiving once closed, and reports the close once', async () => {
    const onclose = jest.fn();
    transport.onclose = onclose;

    await transport.close();
    await transport.close();
    await transport.send({ id: 1, jsonrpc: '2.0', result: {} });
    postFromFrame({ data: { id: 2, jsonrpc: '2.0', method: 'tools/list', type: OTUS_MCP_MESSAGE_TYPE } });

    expect(onclose).toHaveBeenCalledTimes(1);
    expect(targetWindow.postMessage).not.toHaveBeenCalled();
    expect(onmessage).not.toHaveBeenCalled();
  });
});
