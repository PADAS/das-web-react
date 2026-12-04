import { ATLAS_SUBJECT_ID, createAtlasSubject, createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { showPopup } from '../../../ducks/popup';
import { showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { updateTrackState } from '../../../ducks/map-ui';

import showSubject from './';

describe('AtlasTools - tools - showSubject', () => {
  let state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({ data: { subjectStore: { [ATLAS_SUBJECT_ID]: createAtlasSubject() } } });
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('shows the subject, frames it and opens its popup at its last position', async () => {
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([
      showSubjectsFromAtlas(ATLAS_SUBJECT_ID),
      showPopup('subject', expect.objectContaining({ coordinates: [36.8, -1.3] })),
    ]);
    expect(toolContextMock.environment.map.flyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [36.8, -1.3] }));
    expect(result.content[0].text)
      .toBe(`Moved the map to subject ${ATLAS_SUBJECT_ID} at its last known position and opened its popup.`);
  });

  test('pins the subject\'s track when asked to', async () => {
    const toolContextMock = createToolContextMock(state);

    await showSubject({ id: ATLAS_SUBJECT_ID, track: true }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toContainEqual(updateTrackState({ pinned: [ATLAS_SUBJECT_ID], visible: [] }));
  });

  test('shows a static sensor without pinning a track it does not have', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ is_static: true });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID, track: true }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
    expect(result.content[0].text).toMatch(/; it has no track to pin\.$/);
    expect(toolContextMock.store.getActions().map((action) => action.type)).not.toContain(updateTrackState({}).type);
  });

  test('refuses fishing gear, which the Gear tab shows', async () => {
    state.data.subjectStore[ATLAS_SUBJECT_ID] = createAtlasSubject({ subject_subtype: 'ropeless_buoy_device' });
    const toolContextMock = createToolContextMock(state);

    const result = await showSubject({ id: ATLAS_SUBJECT_ID }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Nothing changed: subject ${ATLAS_SUBJECT_ID} is fishing gear, shown in the Gear tab.`);
    expect(toolContextMock.store.getActions()).toEqual([]);
  });
});
