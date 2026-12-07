import {
  createAtlasToolsState,
  createToolContextMock,
  readMapView,
  setMapLayersRestoredOnReload,
} from '../../../__test-helpers/atlasTools';
import {
  hideAnalyzers,
  mapLayerFilterPersistenceConfig,
  showAnalyzersForSession,
} from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import showAnalyzer from './';

const ANALYZER_ID = '4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a';

describe('AtlasTools - handlers - showAnalyzer', () => {
  let state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMapLayersRestoredOnReload(true);
    state = createAtlasToolsState({
      data: {
        analyzerFeatures: {
          data: [{
            geojson: {
              features: [{ geometry: { coordinates: [[36, -2], [37, -1]], type: 'LineString' }, type: 'Feature' }],
              type: 'FeatureCollection',
            },
            id: ANALYZER_ID,
          }],
        },
      },
    });
  });

  afterEach(() => {
    warn.mockRestore();
    window.localStorage.clear();
  });

  test('shows a hidden analyzer and fits the map to its outline', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideAnalyzers(ANALYZER_ID));

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);
    const view = readMapView(toolContextMock.environment.map);

    expect(result.content[0].text)
      .toBe(`Showed analyzer ${ANALYZER_ID} until the page reloads and fitted the map to it.`);
    expect(toolContextMock.store.getState().data.mapLayerFilter.hiddenAnalyzerIDs).toEqual([]);
    expect(view.center[0]).toBeCloseTo(36.5);
    expect(view.center[1]).toBeCloseTo(-1.5);
  });

  test('shows the analyzer for the session only, so the stored copy keeps it hidden', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideAnalyzers(ANALYZER_ID));

    await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);
    const mapLayerFilter = toolContextMock.store.getState().data.mapLayerFilter;
    const storedHiddenIDs = mapLayerFilterPersistenceConfig.transforms.reduce(
      (value, transform) => transform.in(value, 'hiddenAnalyzerIDs', mapLayerFilter),
      mapLayerFilter.hiddenAnalyzerIDs
    );

    expect(storedHiddenIDs).toEqual([ANALYZER_ID]);
  });

  test('leaves the time slider open', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(true);
    expect(result.content[0].text).not.toMatch(/time slider/);
  });

  test('says an analyzer the user hid shows until the page reloads, though Atlas showed it before', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideAnalyzers(ANALYZER_ID));
    toolContextMock.store.dispatch(showAnalyzersForSession(ANALYZER_ID));

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(result.content[0].text)
      .toBe(`Showed analyzer ${ANALYZER_ID} until the page reloads and fitted the map to it.`);
  });

  test('does not say an analyzer the user never hid shows until the page reloads', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed analyzer ${ANALYZER_ID} and fitted the map to it.`);
  });

  test('says nothing of reloads for an analyzer the user hid when map layers are not restored', async () => {
    setMapLayersRestoredOnReload(false);
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideAnalyzers(ANALYZER_ID));

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed analyzer ${ANALYZER_ID} and fitted the map to it.`);
  });

  test('refuses an analyzer that is not active', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showAnalyzer({ id: '00000000-0000-4000-8000-000000000000' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });

  test('refuses on a site without analyzers', async () => {
    state.view.systemConfig.analyzers_enabled = false;
    const toolContextMock = createToolContextMock(state);

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
