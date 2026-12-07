import {
  createAtlasToolsState,
  createToolContextMock,
  setMapLayersRestoredOnReload,
} from '../../../__test-helpers/atlasTools';
import { setMapLayersFilterText } from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import searchMapLayers from './';

describe('AtlasTools - handlers - searchMapLayers', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMapLayersRestoredOnReload(true);
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
    window.localStorage.clear();
  });

  const getSearchText = () => toolContextMock.store.getState().data.mapLayerFilter.text;

  test('searches Map Layers without opening it when no tab is given', async () => {
    const result = await searchMapLayers({ text: 'rhino' }, toolContextMock.context);

    expect(getSearchText()).toBe('rhino');
    expect(result.content[0].text).toBe('Searched Map Layers for "rhino" until the page reloads.');
    expect(toolContextMock.environment.history.entries).toHaveLength(1);
  });

  test('does not say a search for the user\'s own text lasts until the page reloads', async () => {
    toolContextMock.store.dispatch(setMapLayersFilterText('rhino'));

    const result = await searchMapLayers({ text: 'rhino' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Searched Map Layers for "rhino".');
  });

  test('says a search for other text than the user\'s lasts until the page reloads', async () => {
    toolContextMock.store.dispatch(setMapLayersFilterText('fence'));

    const result = await searchMapLayers({ text: 'rhino' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Searched Map Layers for "rhino" until the page reloads.');
  });

  test('says a search for the user\'s text lasts until reload when map layers are not restored', async () => {
    setMapLayersRestoredOnReload(false);
    toolContextMock.store.dispatch(setMapLayersFilterText('rhino'));

    const result = await searchMapLayers({ text: 'rhino' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Searched Map Layers for "rhino" until the page reloads.');
  });

  test('does not say clearing the search lasts until the page reloads when map layers are not restored', async () => {
    setMapLayersRestoredOnReload(false);
    toolContextMock.store.dispatch(setMapLayersFilterText('rhino'));

    const result = await searchMapLayers({ text: '' }, toolContextMock.context);

    expect(getSearchText()).toBe('');
    expect(result.content[0].text).toBe('Searched Map Layers for "".');
  });

  test('opens the tab asked for once, through the navigation data', async () => {
    const result = await searchMapLayers({ tab: 'features', text: 'fence' }, toolContextMock.context);

    expect(toolContextMock.environment.location.pathname).toBe('/layers');
    expect(toolContextMock.environment.navigationData).toEqual({ mapLayersTab: 'features' });
    expect(result.content[0].text)
      .toBe('Searched Map Layers for "fence" until the page reloads, and opened its features tab.');
  });

  test('switches the tab of a Map Layers panel already open', async () => {
    const location = { hash: '', key: 'layers', pathname: '/layers', search: '', state: null };
    toolContextMock = createToolContextMock(state, { environment: { location } });

    const result = await searchMapLayers({ tab: 'features', text: 'fence' }, toolContextMock.context);

    expect(toolContextMock.environment.navigationData).toEqual({ mapLayersTab: 'features' });
    expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
    expect(result.content[0].text)
      .toBe('Searched Map Layers for "fence" until the page reloads, and opened its features tab.');
  });

  test('refuses a tab the site turned off', async () => {
    state.view.systemConfig.analyzers_enabled = false;

    const result = await searchMapLayers({ tab: 'analyzers', text: 'fence' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getSearchText()).toBe('');
  });

  test('refuses when Map Layers is turned off', async () => {
    Object.keys(state.view.systemConfig).forEach((flag) => {
      state.view.systemConfig[flag] = false;
    });

    const result = await searchMapLayers({ text: 'fence' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Nothing changed: Map Layers is turned off on this site.');
  });
});
