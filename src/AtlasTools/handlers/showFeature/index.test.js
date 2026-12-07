import { createAtlasToolsState, createToolContextMock, readMapView } from '../../../__test-helpers/atlasTools';
import { hideFeatures, mapLayerFilterPersistenceConfig } from '../../../ducks/map-layer-filter';
import { hidePopup } from '../../../ducks/popup';
import { setMapFeatureHighlightIDs } from '../../../ducks/mapFeatureHighlight';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import showFeature from './';

const FEATURE_ID = '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f';

describe('AtlasTools - handlers - showFeature', () => {
  let state, warn;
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
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getState = (toolContextMock) => toolContextMock.store.getState();

  test('shows and highlights the feature, fits the map to it and opens its popup at its centre', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideFeatures(FEATURE_ID));

    const result = await showFeature({ id: FEATURE_ID }, toolContextMock.context);
    const view = readMapView(toolContextMock.environment.map);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text)
      .toBe(`Showed feature ${FEATURE_ID} until the page reloads, fitted the map to it and opened its popup.`);
    expect(getState(toolContextMock).data.mapLayerFilter.hiddenFeatureIDs).toEqual([]);
    expect(getState(toolContextMock).view.openMapFeatureTypeNames).toContain('Fences');
    expect(getState(toolContextMock).view.mapFeatureHighlightIDs).toEqual([FEATURE_ID]);
    expect(getState(toolContextMock).view.popup).toEqual(expect.objectContaining({
      data: expect.objectContaining({
        coordinates: [36.5, -1.5],
        properties: { id: FEATURE_ID, name: 'North fence' },
      }),
      type: 'feature-symbol',
    }));
    expect(view.center[0]).toBeCloseTo(36.5);
    expect(view.center[1]).toBeCloseTo(-1.5);
  });

  test('shows the feature for the session only, so the stored copy keeps it hidden', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideFeatures(FEATURE_ID));

    await showFeature({ id: FEATURE_ID }, toolContextMock.context);
    const mapLayerFilter = getState(toolContextMock).data.mapLayerFilter;
    const storedHiddenIDs = mapLayerFilterPersistenceConfig.transforms.reduce(
      (value, transform) => transform.in(value, 'hiddenFeatureIDs', mapLayerFilter),
      mapLayerFilter.hiddenFeatureIDs
    );

    expect(storedHiddenIDs).toEqual([FEATURE_ID]);
  });

  test('clears the highlight once its popup closes', async () => {
    const toolContextMock = createToolContextMock(state);

    await showFeature({ id: FEATURE_ID }, toolContextMock.context);
    toolContextMock.store.dispatch(hidePopup(getState(toolContextMock).view.popup.id));

    expect(getState(toolContextMock).view.mapFeatureHighlightIDs).toEqual([]);
  });

  test('leaves a highlight set since in place when its popup closes', async () => {
    const toolContextMock = createToolContextMock(state);

    await showFeature({ id: FEATURE_ID }, toolContextMock.context);
    toolContextMock.store.dispatch(setMapFeatureHighlightIDs(['another-feature']));
    toolContextMock.store.dispatch(hidePopup(getState(toolContextMock).view.popup.id));

    expect(getState(toolContextMock).view.mapFeatureHighlightIDs).toEqual(['another-feature']);
  });

  test('leaves the time slider open', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = await showFeature({ id: FEATURE_ID }, toolContextMock.context);

    expect(getState(toolContextMock).view.timeSliderState.active).toBe(true);
    expect(result.content[0].text).not.toMatch(/time slider/);
  });

  test('shows a feature of unknown extent without moving the map', async () => {
    state.data.featureSets.data[0].types[0].feature_summaries[0].bounds = null;
    const toolContextMock = createToolContextMock(state);
    const viewBefore = readMapView(toolContextMock.environment.map);

    const result = await showFeature({ id: FEATURE_ID }, toolContextMock.context);

    expect(result.content[0].text)
      .toBe(`Showed feature ${FEATURE_ID} until the page reloads; its extent is unknown, so the map did not move.`);
    expect(readMapView(toolContextMock.environment.map)).toEqual(viewBefore);
  });

  test('refuses a feature Map Layers does not list', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showFeature({ id: '00000000-0000-4000-8000-000000000000' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
