import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { FIT_MAX_ZOOM } from '../../utils/constants';

import fitBounds from './';

describe('AtlasTools - tools - fitBounds', () => {
  test('fits the map to the bbox without zooming past the fit limit', async () => {
    const toolContextMock = createToolContextMock(createAtlasToolsState());

    const result = await fitBounds({ bbox: [36, -2, 37, -1] }, toolContextMock.context);

    expect(toolContextMock.environment.jumpToLocation)
      .toHaveBeenCalledWith([[36, -2], [37, -1]], undefined, { maxZoom: FIT_MAX_ZOOM });
    expect(result.content[0].text).toBe('Fitted the map to 36, -2, 37, -1.');
  });
});
