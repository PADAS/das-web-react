import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { hideSubjects } from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import setSubjectsVisibility from './';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('AtlasTools - handlers - setSubjectsVisibility', () => {
  let state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState({
      data: {
        subjectGroups: [{
          id: 'group-1',
          name: 'Wildlife',
          subgroups: [],
          subjects: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID],
        }],
        subjectStore: {
          [ATLAS_OTHER_SUBJECT_ID]: createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID }),
          [ATLAS_SUBJECT_ID]: createAtlasSubject(),
        },
      },
    });
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getHiddenSubjectIds = (toolContextMock) => toolContextMock.store.getState()
    .data.mapLayerFilter.hiddenSubjectIDs;

  test('hides the subjects until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(getHiddenSubjectIds(toolContextMock)).toEqual([ATLAS_SUBJECT_ID]);
    expect(result.content[0].text).toBe(`Hid subject ${ATLAS_SUBJECT_ID} on the map until the page reloads.`);
  });

  test('shows the subjects until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    setSubjectsVisibility({ show: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(getHiddenSubjectIds(toolContextMock)).toEqual([]);
  });

  test('shows only the subjects given and hides every other one', () => {
    const toolContextMock = createToolContextMock(state);

    setSubjectsVisibility({ only: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(getHiddenSubjectIds(toolContextMock)).toEqual([ATLAS_OTHER_SUBJECT_ID]);
  });

  test('names the ids it found no subject for', () => {
    const toolContextMock = createToolContextMock(state);

    const result = setSubjectsVisibility({ only: [ATLAS_SUBJECT_ID, UNKNOWN_ID] }, toolContextMock.context);

    expect(getHiddenSubjectIds(toolContextMock)).toEqual([ATLAS_OTHER_SUBJECT_ID]);
    expect(result.content[0].text).toBe(`Showed only subject ${ATLAS_SUBJECT_ID} on the map until the page reloads. `
      + `Not found: ${UNKNOWN_ID}.`);
  });

  test('refuses, hiding nothing, when no id is a subject', () => {
    const toolContextMock = createToolContextMock(state);

    const result = setSubjectsVisibility({ only: [UNKNOWN_ID] }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getHiddenSubjectIds(toolContextMock)).toEqual([]);
  });

  test('refuses on a site without subjects', () => {
    state.view.systemConfig.subjects_enabled = false;

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID] }, createToolContextMock(state).context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });
});
