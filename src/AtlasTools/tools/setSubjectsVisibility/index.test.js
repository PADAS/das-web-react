import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { hideSubjectsFromAtlas, showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import setSubjectsVisibility from './';

describe('AtlasTools - tools - setSubjectsVisibility', () => {
  let state;
  beforeEach(() => {
    state = createAtlasToolsState({
      data: {
        subjectGroups: [{ id: 'group-1', name: 'Wildlife', subgroups: [], subjects: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }],
        subjectStore: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID }),
          [ATLAS_SUBJECT_ID]: createAtlasSubject(),
        },
      },
    });
  });

  test('hides the subjects until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([hideSubjectsFromAtlas(ATLAS_SUBJECT_ID)]);
    expect(result.content[0].text).toBe(`Hid subject ${ATLAS_SUBJECT_ID} on the map until the page reloads.`);
  });

  test('shows the subjects until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);

    setSubjectsVisibility({ show: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([showSubjectsFromAtlas(ATLAS_SUBJECT_ID)]);
  });

  test('shows only the subjects given and hides every other one', () => {
    const toolContextMock = createToolContextMock(state);

    setSubjectsVisibility({ only: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(toolContextMock.store.getActions()).toEqual([
      showSubjectsFromAtlas(ATLAS_SUBJECT_ID),
      hideSubjectsFromAtlas(ATLAS_OTHER_SUBJECT_ID),
    ]);
  });

  test('refuses on a site without subjects', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state.view.systemConfig.subjects_enabled = false;

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID] }, createToolContextMock(state).context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    warn.mockRestore();
  });
});
