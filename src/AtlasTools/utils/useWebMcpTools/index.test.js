import { Provider } from 'react-redux';

import { renderHook, waitFor } from '../../../test-utils';

import { ATLAS_TOOLS } from '../constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import systemConfigReducer, { setSystemConfigFromSystemStatus } from '../../../ducks/system-config';

import useWebMcpTools from './';

describe('AtlasTools - utils - useWebMcpTools', () => {
  let callTool, modelContext, registrations, systemConfig;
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
    systemConfig = { [SYSTEM_CONFIG_FLAGS.WEBMCP]: true };
  });

  afterEach(() => {
    delete navigator.modelContext;
  });

  const renderUseWebMcpTools = () => renderHook(() => useWebMcpTools(callTool), {
    wrapper: ({ children }) => <Provider store={mockStore({ view: { systemConfig } })}>{children}</Provider>,
  });

  test('registers every tool with its title, description, schema and read-only hint', async () => {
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

  test('registers every tool when the server does not send its flag', async () => {
    let systemConfigAction;
    setSystemConfigFromSystemStatus({ site_name: 'Site name' })((action) => {
      systemConfigAction = action;
    });
    systemConfig = systemConfigReducer(undefined, systemConfigAction);

    renderUseWebMcpTools();

    await waitFor(() => expect(registrations.size).toBe(ATLAS_TOOLS.length));
  });

  test('registers nothing when the server turns its flag off, whatever the preview features say', () => {
    systemConfig = { previewFeatures: { webmcp: true }, [SYSTEM_CONFIG_FLAGS.WEBMCP]: false };

    renderUseWebMcpTools();

    expect(modelContext.registerTool).not.toHaveBeenCalled();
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
