import {
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import setTimeSliderAt from '../../utils/setTimeSliderAt';
import { showPopup } from '../../../ducks/popup';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import showSubjectAtTime from './';

jest.mock('../../../utils/tracks', () => ({
  ...jest.requireActual('../../../utils/tracks'),
  fetchTracksIfNecessary: jest.fn(),
}));

jest.mock('../../utils/setTimeSliderAt', () => jest.fn());

const TIME = '2026-11-20T10:00:00.000Z';
const RANGE = { lower: '2026-11-19T10:00:00.000Z', upper: '2026-11-21T10:00:00.000Z' };

describe('AtlasTools - tools - showSubjectAtTime', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], now: new Date('2026-12-03T00:00:00Z') });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({
      data: {
        subjectStore: { [ATLAS_SUBJECT_ID]: createAtlasSubject() },
        tracks: {
          [ATLAS_SUBJECT_ID]: createAtlasTrack([
            { coordinates: [37.1, -1.1], time: '2026-11-20T12:00:00.000Z' },
            { coordinates: [37.0, -1.0], time: '2026-11-20T09:00:00.000Z' },
            { coordinates: [36.9, -0.9], time: '2026-11-19T12:00:00.000Z' },
          ], { since: '2026-11-01T00:00:00.000Z', until: '2026-12-03T00:00:00.000Z' }),
        },
      },
    });
    toolContextMock = createToolContextMock(state);
    setTimeSliderAt.mockImplementation(async (store, { dateRange, virtualDate }) => {
      toolContextMock.setState({
        ...state,
        data: { ...state.data, eventFilter: { filter: { date_range: dateRange } } },
        view: { ...state.view, timeSliderState: { active: true, virtualDate } },
      });
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    warn.mockRestore();
  });

  test('opens the subject popup where the subject was at the time, not at its last position', async () => {
    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(toolContextMock.store.getActions()).toContainEqual(showPopup('subject', {
      coordinates: [37.0, -1.0],
      geometry: { coordinates: [37.0, -1.0], type: 'Point' },
      properties: expect.objectContaining({ id: ATLAS_SUBJECT_ID, title: 'Elephant 1' }),
    }));
    expect(toolContextMock.environment.map.flyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [37.0, -1.0] }));
  });

  test('opens the time slider at the time, over a day either side', async () => {
    await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(setTimeSliderAt).toHaveBeenCalledWith(expect.anything(), { dateRange: RANGE, virtualDate: TIME });
    expect(fetchTracksIfNecessary).toHaveBeenCalledWith([ATLAS_SUBJECT_ID]);
  });

  test('reads a time in the future as now, with a range that ends now', async () => {
    await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: '2027-01-01T00:00:00.000Z' }, toolContextMock.context);

    expect(setTimeSliderAt).toHaveBeenCalledWith(expect.anything(), {
      dateRange: { lower: '2026-12-02T00:00:00.000Z', upper: '2026-12-03T00:00:00.000Z' },
      virtualDate: '2026-12-03T00:00:00.000Z',
    });
  });

  test('says so, without a popup, when the subject has no position before the time', async () => {
    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: '2026-11-19T11:00:00.000Z' }, toolContextMock.context);

    expect(result.content[0].text).toMatch(/has no recorded position at or before it/);
    expect(toolContextMock.store.getActions().map((action) => action.type)).not.toContain(showPopup().type);
  });

  test('refuses a static sensor, as it has no track', async () => {
    toolContextMock = createToolContextMock(createAtlasToolsState({
      data: { subjectStore: { [ATLAS_SUBJECT_ID]: createAtlasSubject({ is_static: true }) } },
    }));

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(setTimeSliderAt).not.toHaveBeenCalled();
  });
});
