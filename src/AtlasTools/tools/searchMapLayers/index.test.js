import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { setMapLayersFilterTextFromAtlas } from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import searchMapLayers from './';

describe('AtlasTools - tools - searchMapLayers', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('searches Map Layers without opening it when no tab is given', async () => {
    const result = await searchMapLayers({ text: 'rhino' }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([setMapLayersFilterTextFromAtlas('rhino')]);
    expect(result.content[0].text).toBe('Searched Map Layers for "rhino" until the page reloads.');
    expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
  });

  test('opens the tab asked for once, through the navigation data', async () => {
    const result = await searchMapLayers({ tab: 'features', text: 'fence' }, toolContextMock.context);

    expect(toolContextMock.environment.navigate).toHaveBeenCalledWith('/layers', undefined, { mapLayersTab: 'features' });
    expect(result.content[0].text).toBe('Searched Map Layers for "fence" until the page reloads, and opened its features tab.');
  });

  test('refuses a tab the site turned off', async () => {
    state.view.systemConfig.analyzers_enabled = false;

    const result = await searchMapLayers({ tab: 'analyzers', text: 'fence' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(toolContextMock.store.getActions()).toEqual([]);
  });

  test('refuses when Map Layers is turned off', async () => {
    state.view.systemConfig = {};

    const result = await searchMapLayers({ text: 'fence' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Nothing changed: Map Layers is turned off on this site.');
  });
});
