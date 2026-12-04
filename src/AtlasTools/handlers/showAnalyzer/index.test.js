import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { FIT_MAX_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { showAnalyzers } from '../../../ducks/map-layer-filter';

import showAnalyzer from './';

const ANALYZER_ID = '4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a';

describe('AtlasTools - tools - showAnalyzer', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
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
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('shows the analyzer and fits the map to its outline', async () => {
    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed analyzer ${ANALYZER_ID} and fitted the map to it.`);
    expect(toolContextMock.store.getActions()).toEqual([showAnalyzers(ANALYZER_ID)]);
    expect(toolContextMock.environment.jumpToLocation)
      .toHaveBeenCalledWith([[36, -2], [37, -1]], undefined, { maxZoom: FIT_MAX_ZOOM });
  });

  test('refuses an analyzer that is not active', async () => {
    const result = await showAnalyzer({ id: '00000000-0000-4000-8000-000000000000' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });

  test('refuses on a site without analyzers', async () => {
    state.view.systemConfig.analyzers_enabled = false;

    const result = await showAnalyzer({ id: ANALYZER_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
