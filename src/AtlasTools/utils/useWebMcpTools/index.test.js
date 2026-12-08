import { combineReducers, legacy_createStore as createStore } from 'redux';
import { Provider } from 'react-redux';

import { act, renderHook, waitFor } from '../../../test-utils';

import { ATLAS_TOOLS } from '../constants';
import tokenReducer, { CLEAR_AUTH, POST_AUTH_SUCCESS } from '../../../ducks/auth';

import useWebMcpTools from './';

describe('AtlasTools - utils - useWebMcpTools', () => {
  let callTool, modelContext, registrations, store, token;
  beforeEach(() => {
    callTool = jest.fn();
    registrations = new Map();
    modelContext = {
      registerTool: jest.fn((tool, options) => {
        if (registrations.has(tool.name)) throw new DOMException('Already registered', 'InvalidStateError');

        registrations.set(tool.name, { options, tool });
      }),
      unregisterTool: jest.fn((name) => registrations.delete(name)),
    };
    navigator.modelContext = modelContext;
    token = { access_token: 'token' };
  });

  afterEach(() => {
    delete navigator.modelContext;
  });

  const renderUseWebMcpTools = () => {
    store = createStore(
      combineReducers({ data: combineReducers({ token: tokenReducer }) }),
      { data: { token } }
    );

    return renderHook(() => useWebMcpTools(callTool), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });
  };

  test('registers every tool for a signed-in user, with its title, description, schema and read-only hint', async () => {
    renderUseWebMcpTools();

    await waitFor(() => expect(registrations.size).toBe(ATLAS_TOOLS.length));
    ATLAS_TOOLS.forEach((tool) => {
      expect(registrations.get(tool.name).tool).toEqual({
        annotations: { readOnlyHint: tool.annotations?.readOnlyHint ?? false },
        description: tool.description,
        execute: expect.any(Function),
        inputSchema: tool.inputSchema,
        name: tool.name,
        title: tool.title,
      });
    });
  });

  test('registers nothing while no user is signed in', () => {
    token = {};

    renderUseWebMcpTools();

    expect(modelContext.registerTool).not.toHaveBeenCalled();
  });

  test('unregisters the tools and aborts their registration signal once the user signs out', async () => {
    renderUseWebMcpTools();
    await waitFor(() => expect(registrations.size).toBe(ATLAS_TOOLS.length));
    const registrationSignal = registrations.get('jump-to').options.signal;

    act(() => store.dispatch({ payload: {}, type: CLEAR_AUTH }));

    expect(registrationSignal.aborted).toBe(true);
    await waitFor(() => expect(registrations.size).toBe(0));
  });

  test('keeps the tools registered when the user\'s token is renewed', async () => {
    renderUseWebMcpTools();
    await waitFor(() => expect(registrations.size).toBe(ATLAS_TOOLS.length));
    const registrationSignal = registrations.get('jump-to').options.signal;

    act(() => store.dispatch({ payload: { data: { access_token: 'renewed token' } }, type: POST_AUTH_SUCCESS }));

    expect(registrationSignal.aborted).toBe(false);
    expect(modelContext.unregisterTool).not.toHaveBeenCalled();
    expect(modelContext.registerTool).toHaveBeenCalledTimes(ATLAS_TOOLS.length);
  });

  test('runs a call through the dispatcher with the agent\'s cancellation signal', async () => {
    const controller = new AbortController();
    callTool.mockImplementation(async () => 'the result');
    renderUseWebMcpTools();
    await waitFor(() => expect(registrations.has('jump-to')).toBe(true));

    const result = await registrations.get('jump-to').tool
      .execute({ coordinates: [1, 2] }, { signal: controller.signal });

    expect(result).toBe('the result');
    expect(callTool).toHaveBeenCalledWith('jump-to', { coordinates: [1, 2] }, { signal: controller.signal });
  });

  test('unregisters the tools and aborts their registration signal once unmounted', async () => {
    const { unmount } = renderUseWebMcpTools();
    await waitFor(() => expect(registrations.size).toBe(ATLAS_TOOLS.length));
    const registrationSignal = registrations.get('jump-to').options.signal;

    unmount();

    expect(registrationSignal.aborted).toBe(true);
    await waitFor(() => expect(registrations.size).toBe(0));
  });

  test('replaces tools an earlier mount left registered', async () => {
    ATLAS_TOOLS.forEach((tool) => registrations.set(tool.name, { tool: { name: tool.name } }));

    renderUseWebMcpTools();

    await waitFor(() => expect(registrations.get('jump-to').tool.execute).toEqual(expect.any(Function)));
    expect(modelContext.unregisterTool).toHaveBeenCalledWith('jump-to');
  });

  test('warns once when it cannot replace tools left registered', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    delete modelContext.unregisterTool;
    ATLAS_TOOLS.forEach((tool) => registrations.set(tool.name, { tool: { name: tool.name } }));

    renderUseWebMcpTools();

    await waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(warn)
      .toHaveBeenCalledWith('[atlas-tools] WebMCP already has the tools from before, and cannot replace them');
    warn.mockRestore();
  });
});
