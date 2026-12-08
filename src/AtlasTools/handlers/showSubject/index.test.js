import {
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createToolContextMock,
  setMapLayersRestoredOnReload,
} from '../../../__test-helpers/atlasTools';
import { hideSubjects, hideSubjectsForSession, showSubjectsForSession } from '../../../ducks/map-layer-filter';
import { MAP_CANVAS_SIZE } from '../../../__test-helpers/mocks';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import showSubject from './';

describe('AtlasTools - handlers - showSubject', () => {
  let state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMapLayersRestoredOnReload(true);
    state = createAtlasToolsState({ data: { subjectStore: { [ATLAS_SUBJECT_ID]: createAtlasSubject() } } });
  });

  afterEach(() => {
    warn.mockRestore();
    window.localStorage.clear();
  });

  const getState = (toolContextMock) => toolContextMock.store.getState();

  test('shows the subject and opens its popup at its last position, with the map moved there', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);
    const subjectPixel = toolContextMock.environment.map.project([36.8, -1.3]);

    expect(getState(toolContextMock).view.popup).toEqual(expect.objectContaining({
      data: expect.objectContaining({ coordinates: [36.8, -1.3] }),
      type: 'subject',
    }));
    expect(subjectPixel.y).toBeCloseTo(MAP_CANVAS_SIZE.height * 2 / 3);
    expect(toolContextMock.environment.history.entries).toHaveLength(2);
    expect(result.content[0].text)
      .toBe(`Moved the map to subject ${ATLAS_SUBJECT_ID} at its last known position and opened its popup.`);
  });

  test('shows a subject the user hid, and says it shows until the page reloads', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(getState(toolContextMock).data.mapLayerFilter.hiddenSubjectIDs).not.toContain(ATLAS_SUBJECT_ID);
    expect(result.content[0].text)
      .toBe(`Showed subject ${ATLAS_SUBJECT_ID} until the page reloads, moved the map to its last known position `
        + 'and opened its popup.');
  });

  test('says a subject the user hid shows until the page reloads, though Atlas showed it before', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));
    toolContextMock.store.dispatch(showSubjectsForSession(ATLAS_SUBJECT_ID));

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(result.content[0].text).toMatch(new RegExp(`^Showed subject ${ATLAS_SUBJECT_ID} until the page reloads, `));
  });

  test('does not say a subject hidden only for the session shows until the page reloads', async () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjectsForSession(ATLAS_SUBJECT_ID));

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(getState(toolContextMock).data.mapLayerFilter.hiddenSubjectIDs).not.toContain(ATLAS_SUBJECT_ID);
    expect(result.content[0].text)
      .toBe(`Moved the map to subject ${ATLAS_SUBJECT_ID} at its last known position and opened its popup.`);
  });

  test('says nothing of reloads for a subject the user hid when map layers are not restored', async () => {
    setMapLayersRestoredOnReload(false);
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(result.content[0].text)
      .toBe(`Moved the map to subject ${ATLAS_SUBJECT_ID} at its last known position and opened its popup.`);
  });

  test('pins the subject\'s track when asked to', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID, track: true }, toolContextMock.context);

    expect(getState(toolContextMock).view.subjectTrackState.pinned).toEqual([ATLAS_SUBJECT_ID]);
    expect(result.content[0].text).toMatch(/, and pinned its track\.$/);
  });

  test('shows a static sensor without pinning a track it does not have', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ is_static: true });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID, track: true }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text).toMatch(/; it has no track to pin\.$/);
    expect(getState(toolContextMock).view.subjectTrackState.pinned).toEqual([]);
  });

  test('closes the time slider first, and says so', async () => {
    state.view.timeSliderState = { active: true, virtualDate: '2026-11-10T00:00:00.000Z' };
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(getState(toolContextMock).view.timeSliderState.active).toBe(false);
    expect(result.content[0].text).toMatch(/opened its popup\. Closed the time slider first\.$/);
  });

  test('refuses fishing gear, which the Gear tab shows', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ subject_subtype: 'ropeless_buoy_device' });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(result.content[0].text)
      .toBe(`Nothing changed: subject ${ATLAS_SUBJECT_ID} is fishing gear, shown in the Gear tab.`);
    expect(getState(toolContextMock).view.popup).toBeNull();
  });
});
