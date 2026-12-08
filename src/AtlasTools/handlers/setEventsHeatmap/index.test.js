import { ATLAS_SUBJECT_ID, createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import setEventsHeatmap from './';

describe('AtlasTools - handlers - setEventsHeatmap', () => {
  let state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({ view: { heatmapSubjectIDs: [ATLAS_SUBJECT_ID] } });
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('turns the events heatmap on in place of the subjects heatmap', () => {
    const toolContextMock = createToolContextMock(state);

    const result = setEventsHeatmap({ on: true }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.showReportHeatmap).toBe(true);
    expect(toolContextMock.store.getState().view.heatmapSubjectIDs).toEqual([]);
    expect(result.content[0].text).toBe('Turned the events heatmap on, in place of any subjects heatmap.');
  });

  test('turns the events heatmap off, leaving the subjects heatmap alone', () => {
    state.view.showReportHeatmap = true;
    const toolContextMock = createToolContextMock(state);

    setEventsHeatmap({ on: false }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.showReportHeatmap).toBe(false);
    expect(toolContextMock.store.getState().view.heatmapSubjectIDs).toEqual([ATLAS_SUBJECT_ID]);
  });

  test('leaves the time slider open, and says the heatmap leaves out events reported after it', () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = setEventsHeatmap({ on: true }, toolContextMock.context);

    expect(toolContextMock.store.getState().view.timeSliderState.active).toBe(true);
    expect(result.content[0].text).toBe('Turned the events heatmap on, in place of any subjects heatmap. '
      + 'The time slider is open at 2026-11-10T00:00:00.000Z, so the heatmap leaves out events reported after it.');
  });

  test('says nothing of a time slider that is open when it turns the heatmap off', () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };

    const result = setEventsHeatmap({ on: false }, createToolContextMock(state).context);

    expect(result.content[0].text).toBe('Turned the events heatmap off.');
  });

  test('refuses on a site without events', () => {
    state.view.systemConfig.events_enabled = false;

    const result = setEventsHeatmap({ on: true }, createToolContextMock(state).context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
