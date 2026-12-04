import { createAtlasToolsState, createToolContextMock, readMapView } from '../../../__test-helpers/atlasTools';
import { FIT_MAX_ZOOM } from '../../utils/constants';

import fitBounds from './';

describe('AtlasTools - handlers - fitBounds', () => {
  let state;
  beforeEach(() => {
    state = createAtlasToolsState();
  });

  test('fits the map to the bbox', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await fitBounds({ bbox: [36, -2, 37, -1] }, toolContextMock.context);
    const view = readMapView(toolContextMock.environment.map);

    expect(view.center[0]).toBeCloseTo(36.5);
    expect(view.center[1]).toBeCloseTo(-1.5);
    expect(result.content[0].text).toBe('Fitted the map to 36, -2, 37, -1.');
  });

  test('does not zoom past the fit limit for a small bbox', async () => {
    const toolContextMock = createToolContextMock(state);

    await fitBounds({ bbox: [36, -2, 36.00001, -1.99999] }, toolContextMock.context);

    expect(readMapView(toolContextMock.environment.map).zoom).toBe(FIT_MAX_ZOOM);
  });

  test('moves to a bbox without area as to a point', async () => {
    const toolContextMock = createToolContextMock(state);

    await fitBounds({ bbox: [36, -2, 36, -2] }, toolContextMock.context);

    expect(readMapView(toolContextMock.environment.map)).toEqual({ center: [36, -2], zoom: 15 });
  });

  test('closes the time slider first, and says so', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = await fitBounds({ bbox: [36, -2, 37, -1] }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(false);
    expect(result.content[0].text).toBe('Fitted the map to 36, -2, 37, -1. Closed the time slider first.');
  });
});
