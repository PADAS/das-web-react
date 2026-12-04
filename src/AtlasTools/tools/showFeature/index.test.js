import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { FIT_MAX_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { openMapFeatureType } from '../../../ducks/map-ui';
import { setMapFeatureHighlightIDs } from '../../../ducks/mapFeatureHighlight';
import { showFeatures } from '../../../ducks/map-layer-filter';
import { showPopup } from '../../../ducks/popup';

import showFeature from './';

const FEATURE_ID = '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f';

describe('AtlasTools - tools - showFeature', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({
      data: {
        featureSets: {
          data: [{
            types: [{
              feature_summaries: [{ bounds: [36, -2, 37, -1], id: FEATURE_ID, name: 'North fence' }],
              name: 'Fences',
            }],
          }],
        },
      },
    });
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const setView = (view) => {
    state = { ...state, view: { ...state.view, ...view } };
    toolContextMock.setState(state);
  };

  test('shows and highlights the feature, fits the map to it and opens its popup at its centre', async () => {
    const result = await showFeature({ id: FEATURE_ID }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(toolContextMock.store.getActions()).toEqual([
      showFeatures(FEATURE_ID),
      openMapFeatureType('Fences'),
      setMapFeatureHighlightIDs([FEATURE_ID]),
      showPopup('feature-symbol', expect.objectContaining({
        coordinates: [36.5, -1.5],
        properties: { id: FEATURE_ID, name: 'North fence' },
      })),
    ]);
    expect(toolContextMock.environment.jumpToLocation)
      .toHaveBeenCalledWith([[36, -2], [37, -1]], undefined, { maxZoom: FIT_MAX_ZOOM });
  });

  test('clears the highlight once its popup closes', async () => {
    await showFeature({ id: FEATURE_ID }, toolContextMock.context);
    setView({ mapFeatureHighlightIDs: [FEATURE_ID], popup: { id: 'feature-popup' } });

    setView({ popup: null });

    expect(toolContextMock.store.getActions()).toContainEqual(setMapFeatureHighlightIDs([]));
  });

  test('leaves a highlight set since in place when its popup closes', async () => {
    await showFeature({ id: FEATURE_ID }, toolContextMock.context);
    setView({ mapFeatureHighlightIDs: ['another-feature'], popup: null });

    const highlightClears = toolContextMock.store.getActions()
      .filter((action) => action.type === setMapFeatureHighlightIDs().type && !action.payload.length);

    expect(highlightClears).toEqual([]);
  });

  test('shows a feature of unknown extent without moving the map', async () => {
    state.data.featureSets.data[0].types[0].feature_summaries[0].bounds = null;

    const result = await showFeature({ id: FEATURE_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed feature ${FEATURE_ID}; its extent is unknown, so the map did not move.`);
    expect(toolContextMock.environment.jumpToLocation).not.toHaveBeenCalled();
  });

  test('refuses a feature Map Layers does not list', async () => {
    const result = await showFeature({ id: '00000000-0000-4000-8000-000000000000' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
