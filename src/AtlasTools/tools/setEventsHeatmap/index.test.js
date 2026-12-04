import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import setEventsHeatmap from './';

describe('AtlasTools - tools - setEventsHeatmap', () => {
  test('turns the events heatmap on in place of the subjects heatmap', () => {
    const toolContextMock = createToolContextMock(createAtlasToolsState());

    const result = setEventsHeatmap({ on: true }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([updateHeatmapSubjects([]), setReportHeatmapVisibility(true)]);
    expect(result.content[0].text).toBe('Turned the events heatmap on, in place of any subjects heatmap.');
  });

  test('turns the events heatmap off, leaving the subjects heatmap alone', () => {
    const toolContextMock = createToolContextMock(createAtlasToolsState());

    setEventsHeatmap({ on: false }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([setReportHeatmapVisibility(false)]);
  });

  test('refuses on a site without events', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const state = createAtlasToolsState();
    state.view.systemConfig.events_enabled = false;

    const result = setEventsHeatmap({ on: true }, createToolContextMock(state).context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    warn.mockRestore();
  });
});
