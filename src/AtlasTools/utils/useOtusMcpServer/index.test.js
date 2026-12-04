import { act, renderHook, waitFor } from '../../../test-utils';

import { OTUS_MCP_MESSAGE_TYPE } from '../constants';
import toolResult from '../toolResult';

import { AtlasToolsContext } from '../../';
import useOtusMcpServer from './';

const ORIGIN = 'https://otus.example.org';

describe('AtlasTools - utils - useOtusMcpServer', () => {
  let atlasTools, callTool, frameWindow;
  beforeEach(() => {
    callTool = jest.fn(async () => toolResult('Moved the map.'));
    atlasTools = { callTool };
    frameWindow = { postMessage: jest.fn() };
  });

  const renderUseOtusMcpServer = () => renderHook(() => useOtusMcpServer(), {
    wrapper: ({ children }) => <AtlasToolsContext.Provider value={atlasTools}>{children}</AtlasToolsContext.Provider>,
  });

  const postFromFrame = (data, source = frameWindow) => act(async () => {
    window.dispatchEvent(new MessageEvent('message', {
      data: { jsonrpc: '2.0', type: OTUS_MCP_MESSAGE_TYPE, ...data },
      origin: ORIGIN,
      source,
    }));
  });

  const initialize = (id = 1, source = frameWindow) => postFromFrame({
    id,
    method: 'initialize',
    params: { capabilities: {}, clientInfo: { name: 'otus', version: '1.0.0' }, protocolVersion: '2025-11-25' },
  }, source);

  const findReply = (targetWindow, id) => targetWindow.postMessage.mock.calls
    .map((call) => call[0])
    .find((message) => message.id === id);

  test('serves the tools to the frame over postMessage once the session opens', async () => {
    const { result } = renderUseOtusMcpServer();

    let isOpen;
    await act(async () => {
      isOpen = await result.current.openMcpSession({ origin: ORIGIN, targetWindow: frameWindow });
    });
    await initialize();
    await postFromFrame({ method: 'notifications/initialized' });
    await postFromFrame({ id: 2, method: 'tools/call', params: { arguments: { coordinates: [1, 2] }, name: 'jump-to' } });

    expect(isOpen).toBe(true);
    await waitFor(() => expect(findReply(frameWindow, 2)).toEqual({
      id: 2,
      jsonrpc: '2.0',
      result: toolResult('Moved the map.'),
      type: OTUS_MCP_MESSAGE_TYPE,
    }));
    expect(callTool).toHaveBeenCalledWith('jump-to', { coordinates: [1, 2] }, expect.anything());
  });

  const openSession = (result, targetWindow = frameWindow) => act(async () => {
    await result.current.openMcpSession({ origin: ORIGIN, targetWindow });
  });

  test('answers the handshake with protocol version 2025-11-25', async () => {
    const { result } = renderUseOtusMcpServer();

    await openSession(result);
    await initialize();

    await waitFor(() => expect(findReply(frameWindow, 1)?.result?.protocolVersion).toBe('2025-11-25'));
  });

  test('accepts a new handshake from the same frame once a new session opens', async () => {
    const { result } = renderUseOtusMcpServer();

    await openSession(result);
    await initialize(1);
    await waitFor(() => expect(findReply(frameWindow, 1)).toBeDefined());
    await openSession(result);
    await initialize(2);

    await waitFor(() => expect(findReply(frameWindow, 2)?.result?.protocolVersion).toBe('2025-11-25'));
  });

  test('answers a handshake it refuses with a JSON-RPC error', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderUseOtusMcpServer();

    await openSession(result);
    await postFromFrame({ id: 1, method: 'initialize', params: { protocolVersion: 7 } });

    await waitFor(() => expect(findReply(frameWindow, 1)?.error?.code).toEqual(expect.any(Number)));
    warn.mockRestore();
  });

  test('reports a call\'s start under the frame\'s progress token and aborts it on the frame\'s cancellation', async () => {
    let signal;
    callTool.mockImplementation((name, args, options) => {
      signal = options.signal;
      options.onStart();

      return new Promise(() => {});
    });
    const { result } = renderUseOtusMcpServer();

    await openSession(result);
    await initialize();
    await postFromFrame({
      id: 'atlas-1-1',
      method: 'tools/call',
      params: { _meta: { progressToken: 'atlas-1-1' }, arguments: {}, name: 'jump-to' },
    });
    await postFromFrame({ method: 'notifications/cancelled', params: { requestId: 'atlas-1-1' } });

    expect(frameWindow.postMessage).toHaveBeenCalledWith({
      jsonrpc: '2.0',
      method: 'notifications/progress',
      params: { message: 'started', progress: 0, progressToken: 'atlas-1-1' },
      type: OTUS_MCP_MESSAGE_TYPE,
    }, ORIGIN);
    expect(signal.aborted).toBe(true);
  });

  test('ignores the cancellation of a call that already finished', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderUseOtusMcpServer();

    await openSession(result);
    await initialize();
    await postFromFrame({ id: 'atlas-1-1', method: 'tools/call', params: { arguments: {}, name: 'jump-to' } });
    await waitFor(() => expect(findReply(frameWindow, 'atlas-1-1')).toBeDefined());
    const messageCount = frameWindow.postMessage.mock.calls.length;
    await postFromFrame({ method: 'notifications/cancelled', params: { requestId: 'atlas-1-1' } });

    expect(frameWindow.postMessage).toHaveBeenCalledTimes(messageCount);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('stops answering the frame of a session once a new one opens', async () => {
    const otherFrameWindow = { postMessage: jest.fn() };
    const { result } = renderUseOtusMcpServer();

    await act(async () => {
      await result.current.openMcpSession({ origin: ORIGIN, targetWindow: frameWindow });
      await result.current.openMcpSession({ origin: ORIGIN, targetWindow: otherFrameWindow });
    });
    await initialize(1);
    await initialize(2, otherFrameWindow);

    await waitFor(() => expect(findReply(otherFrameWindow, 2)).toBeDefined());
    expect(frameWindow.postMessage).not.toHaveBeenCalled();
  });

  test('resolves false for a session closed while it was opening', async () => {
    const { result } = renderUseOtusMcpServer();

    let isOpen;
    await act(async () => {
      const opening = result.current.openMcpSession({ origin: ORIGIN, targetWindow: frameWindow });
      result.current.closeMcpSession();
      isOpen = await opening;
    });
    await initialize();

    expect(isOpen).toBe(false);
    expect(frameWindow.postMessage).not.toHaveBeenCalled();
  });

  test('closes the session once unmounted', async () => {
    const { result, unmount } = renderUseOtusMcpServer();

    await act(async () => {
      await result.current.openMcpSession({ origin: ORIGIN, targetWindow: frameWindow });
    });
    unmount();
    await initialize();

    expect(frameWindow.postMessage).not.toHaveBeenCalled();
  });

  test('keeps the same functions across renders', () => {
    const { rerender, result } = renderUseOtusMcpServer();
    const firstResult = result.current;

    rerender();

    expect(result.current).toBe(firstResult);
  });
});
