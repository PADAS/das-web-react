import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';

import jumpTo from './';

describe('AtlasTools - tools - jumpTo', () => {
  test('flies to the point at zoom 15 by default, as one camera move', async () => {
    const toolContextMock = createToolContextMock(createAtlasToolsState());

    const result = await jumpTo({ coordinates: [36.8, -1.3] }, toolContextMock.context);

    expect(toolContextMock.cameraHistory.begin).toHaveBeenCalledTimes(1);
    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith([36.8, -1.3], 15, { isFlight: true });
    expect(result.content[0].text).toBe('Moved the map to 36.8, -1.3 at zoom 15.');
  });

  test('flies at the zoom given', async () => {
    const toolContextMock = createToolContextMock(createAtlasToolsState());

    await jumpTo({ coordinates: [36.8, -1.3], zoom: 9 }, toolContextMock.context);

    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith([36.8, -1.3], 9, { isFlight: true });
  });
});
