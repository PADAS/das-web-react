import {
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import showSubjectsHeatmap from './';

describe('AtlasTools - tools - showSubjectsHeatmap', () => {
  let state, warn;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], now: new Date('2026-12-03T00:00:00Z') });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({
      data: {
        subjectStore: { [ATLAS_SUBJECT_ID]: createAtlasSubject() },
        tracks: {
          [ATLAS_SUBJECT_ID]: createAtlasTrack([
            { coordinates: [37, -2], time: '2026-12-02T00:00:00.000Z' },
            { coordinates: [36, -1], time: '2026-12-01T00:00:00.000Z' },
          ], { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' }),
        },
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
  });

  test('shows the subjects heatmap in place of the events heatmap and fits the map to it', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectsHeatmap({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(toolContextMock.store.getActions())
      .toEqual([setReportHeatmapVisibility(false), updateHeatmapSubjects([ATLAS_SUBJECT_ID])]);
    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith([[36, -2], [37, -1]], undefined, { maxZoom: 17 });
    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
  });

  test('refuses a static sensor, which has no track', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ is_static: true });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubjectsHeatmap({ ids: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
