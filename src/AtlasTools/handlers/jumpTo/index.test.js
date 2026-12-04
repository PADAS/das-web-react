import { createAtlasToolsState, createToolContextMock, readMapView } from '../../../__test-helpers/atlasTools';

import jumpTo from './';

describe('AtlasTools - handlers - jumpTo', () => {
  let state;
  beforeEach(() => {
    state = createAtlasToolsState();
  });

  test('moves the map to the point at zoom 15 by default, in one entry Back undoes', async () => {
    const toolContextMock = createToolContextMock(state);
    const viewBefore = readMapView(toolContextMock.environment.map);

    const result = await jumpTo({ coordinates: [36.8, -1.3] }, toolContextMock.context);
    const history = toolContextMock.environment.history;

    expect(readMapView(toolContextMock.environment.map)).toEqual({ center: [36.8, -1.3], zoom: 15 });
    expect(history.entries).toHaveLength(2);
    expect(history.entries[0].state.atlasCamera.zoom).toBe(viewBefore.zoom);
    expect(history.entries[1].state.atlasCamera.zoom).toBe(15);
    expect(result.content[0].text).toBe('Moved the map to 36.8, -1.3 at zoom 15.');
  });

  test('moves the map at the zoom given', async () => {
    const toolContextMock = createToolContextMock(state);

    await jumpTo({ coordinates: [36.8, -1.3], zoom: 9 }, toolContextMock.context);

    expect(readMapView(toolContextMock.environment.map)).toEqual({ center: [36.8, -1.3], zoom: 9 });
  });

  test('closes the time slider first, and says so', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = await jumpTo({ coordinates: [36.8, -1.3] }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(false);
    expect(result.content[0].text).toBe('Moved the map to 36.8, -1.3 at zoom 15. Closed the time slider first.');
  });
});
