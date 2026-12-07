import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createToolContextMock,
  setMapLayersRestoredOnReload,
} from '../../../__test-helpers/atlasTools';
import { hideSubjects, hideSubjectsForSession, showSubjectsForSession } from '../../../ducks/map-layer-filter';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import setSubjectsVisibility from './';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('AtlasTools - handlers - setSubjectsVisibility', () => {
  let state, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMapLayersRestoredOnReload(true);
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
    window.localStorage.clear();
  });

  const getHiddenSubjectIds = (toolContextMock) => toolContextMock.store.getState()
    .data.mapLayerFilter.hiddenSubjectIDs;

  test('hides a subject the user had shown until the page reloads', () => {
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

  test('does not say hiding a subject the user had hidden lasts until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));
    toolContextMock.store.dispatch(showSubjectsForSession(ATLAS_SUBJECT_ID));

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(getHiddenSubjectIds(toolContextMock)).toEqual([ATLAS_SUBJECT_ID]);
    expect(result.content[0].text).toBe(`Hid subject ${ATLAS_SUBJECT_ID} on the map.`);
  });

  test('names the subjects the user had shown among those it hides, as hidden until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text)
      .toBe(`Hid 2 subjects on the map, subject ${ATLAS_OTHER_SUBJECT_ID} until the page reloads.`);
  });

  test('says a subject the user hid shows until the page reloads, though Atlas showed it before', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));
    toolContextMock.store.dispatch(showSubjectsForSession(ATLAS_SUBJECT_ID));

    const result = setSubjectsVisibility({ show: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed subject ${ATLAS_SUBJECT_ID} on the map until the page reloads.`);
  });

  test('does not say a subject hidden only for the session shows until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjectsForSession(ATLAS_SUBJECT_ID));

    const result = setSubjectsVisibility({ show: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed subject ${ATLAS_SUBJECT_ID} on the map.`);
  });

  test('says nothing of reloads for a subject the user hid when map layers are not restored', () => {
    setMapLayersRestoredOnReload(false);
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));

    const result = setSubjectsVisibility({ show: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed subject ${ATLAS_SUBJECT_ID} on the map.`);
  });

  test('says hiding a subject the user hid lasts until the page reloads when map layers are not restored', () => {
    setMapLayersRestoredOnReload(false);
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_SUBJECT_ID));
    toolContextMock.store.dispatch(showSubjectsForSession(ATLAS_SUBJECT_ID));

    const result = setSubjectsVisibility({ hide: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Hid subject ${ATLAS_SUBJECT_ID} on the map until the page reloads.`);
  });

  test('says showing only some subjects lasts until the page reloads when map layers are not restored', () => {
    setMapLayersRestoredOnReload(false);
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_OTHER_SUBJECT_ID));

    const result = setSubjectsVisibility({ only: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed only subject ${ATLAS_SUBJECT_ID} on the map until the page reloads.`);
  });

  test('names the subjects the user hid among those it shows, as shown until the page reloads', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_OTHER_SUBJECT_ID));

    const result = setSubjectsVisibility({ show: [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe('Showed 2 subjects on the map, '
      + `subject ${ATLAS_OTHER_SUBJECT_ID} until the page reloads.`);
  });

  test('does not say showing only some subjects lasts until the page reloads when the user hid every other one', () => {
    const toolContextMock = createToolContextMock(state);
    toolContextMock.store.dispatch(hideSubjects(ATLAS_OTHER_SUBJECT_ID));

    const result = setSubjectsVisibility({ only: [ATLAS_SUBJECT_ID] }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Showed only subject ${ATLAS_SUBJECT_ID} on the map.`);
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
