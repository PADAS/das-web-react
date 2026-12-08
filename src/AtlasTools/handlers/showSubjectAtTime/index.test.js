import {
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createAtlasTrack,
  createToolContextMock,
  mountTimeSliderMock,
  setMapLayersRestoredOnReload,
} from '../../../__test-helpers/atlasTools';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import { hideSubjects } from '../../../ducks/map-layer-filter';
import { MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';
import { MAP_CONTROLS_PADDING_PIXELS } from '../../../hooks/useJumpToLocation';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { VERTICAL_NAV_RAIL_WIDTH_PIXELS } from '../../../constants';

import showSubjectAtTime from './';

jest.mock('../../../utils/tracks', () => ({
  ...jest.requireActual('../../../utils/tracks'),
  fetchTracksIfNecessary: jest.fn(),
}));

const TIME = '2026-11-20T10:00:00.000Z';
const USER_DATE_RANGE = { lower: '2026-11-01T00:00:00.000Z', upper: null };

describe('AtlasTools - handlers - showSubjectAtTime', () => {
  let state, toolContextMock, unmountTimeSlider, warn;
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['clearInterval', 'clearTimeout', 'setInterval', 'setTimeout'],
      now: new Date('2026-12-03T00:00:00.000Z'),
    });
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMapLayersRestoredOnReload(true);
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
  });

  afterEach(() => {
    unmountTimeSlider();
    jest.useRealTimers();
    warn.mockRestore();
    window.localStorage.clear();
  });

  const createMock = () => {
    toolContextMock = createToolContextMock(state);
    unmountTimeSlider = mountTimeSliderMock(toolContextMock.store);
  };

  const getState = () => toolContextMock.store.getState();

  test('opens the subject popup where the subject was at the time, not at its last position', async () => {
    createMock();

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(getState().view.popup).toEqual(expect.objectContaining({
      data: expect.objectContaining({
        coordinates: [37.0, -1.0],
        properties: expect.objectContaining({ id: ATLAS_SUBJECT_ID, title: 'Elephant 1' }),
      }),
      type: 'subject',
    }));
  });

  test('frames the subject a third of the way up the visible map, for this move only', async () => {
    createMock();
    const map = toolContextMock.environment.map;
    const paddingBefore = map.getPadding();

    await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);
    const subjectPixel = map.project([37.0, -1.0]);

    expect(subjectPixel.x)
      .toBeCloseTo((MAP_CANVAS_SIZE.width + VERTICAL_NAV_RAIL_WIDTH_PIXELS - MAP_CONTROLS_PADDING_PIXELS) / 2);
    expect(subjectPixel.y).toBeCloseTo(MAP_CANVAS_SIZE.height * 2 / 3);
    expect(map.getPadding()).toEqual(paddingBefore);
  });

  test('opens the time slider at the time, over a day either side, for the session only', async () => {
    createMock();

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(getState().view.timeSliderState).toMatchObject({ active: true, virtualDate: TIME });
    expect(getState().data.eventFilter.filter.date_range)
      .toMatchObject({ lower: '2026-11-19T10:00:00.000Z', upper: '2026-11-21T10:00:00.000Z' });
    expect(result.content[0].text).toBe(`Showed subject ${ATLAS_SUBJECT_ID} where it was at `
      + `${TIME}, with the time slider there. The date range the Events and Patrols filters share is `
      + '2026-11-19T10:00:00.000Z to '
      + '2026-11-21T10:00:00.000Z until the time slider closes or the page reloads.');
    expect(fetchTracksIfNecessary).toHaveBeenCalledWith([ATLAS_SUBJECT_ID]);
  });

  test('shows a subject the user hid, and says it shows until the page reloads', async () => {
    createMock();
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(getState().data.mapLayerFilter.hiddenSubjectIDs).not.toContain(ATLAS_SUBJECT_ID);
    expect(result.content[0].text)
      .toMatch(new RegExp(`^Showed subject ${ATLAS_SUBJECT_ID} until the page reloads, where it was at ${TIME}, `));
  });

  test('says nothing of reloads for a subject the user hid when map layers are not restored', async () => {
    setMapLayersRestoredOnReload(false);
    createMock();
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(result.content[0].text).toMatch(new RegExp(`^Showed subject ${ATLAS_SUBJECT_ID} where it was at ${TIME}, `));
  });

  test('restores the user\'s date range when the slider closes', async () => {
    createMock();

    await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);
    toolContextMock.context.closeTimeSlider();

    expect(getState().data.eventFilter.filter.date_range).toEqual(USER_DATE_RANGE);
  });

  test('reads a time in the future as now, with a range that ends now', async () => {
    createMock();

    await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: '2027-01-01T00:00:00.000Z' }, toolContextMock.context);

    expect(getState().view.timeSliderState.virtualDate).toBe('2026-12-03T00:00:00.000Z');
    expect(getState().data.eventFilter.filter.date_range)
      .toMatchObject({ lower: '2026-12-02T00:00:00.000Z', upper: '2026-12-03T00:00:00.000Z' });
  });

  test('says so, without a popup, when the subject has no position in the day before the time', async () => {
    createMock();

    const result = await showSubjectAtTime(
      { id: ATLAS_SUBJECT_ID, time: '2026-11-19T11:00:00.000Z' },
      toolContextMock.context
    );

    expect(result.content[0].text).toMatch(/has no recorded position in the day up to it/);
    expect(getState().view.popup).toBeNull();
  });

  test('says so when the subject\'s last position before the time is older than the range', async () => {
    createMock();

    const result = await showSubjectAtTime(
      { id: ATLAS_SUBJECT_ID, time: '2026-11-21T13:00:00.000Z' },
      toolContextMock.context
    );

    expect(result.content[0].text).toMatch(/has no recorded position in the day up to it/);
    expect(getState().view.popup).toBeNull();
  });

  test('fails, saying so, when the subject\'s track does not load', async () => {
    createMock();
    jest.spyOn(toolContextMock.context, 'waitForTracks').mockResolvedValue(false);

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
    expect(result.content[0].text).toMatch(/the track of subject .* did not load, so it is not shown/);
    expect(getState().view.popup).toBeNull();
  });

  test('refuses a static sensor, as it has no track', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ is_static: true });
    createMock();

    const result = await showSubjectAtTime({ id: ATLAS_SUBJECT_ID, time: TIME }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getState().view.timeSliderState.active).toBe(false);
  });
});
