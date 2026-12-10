import subjectsTabReducer, { INITIAL_STATE, setSubjectTreeNodeExpanded, setSubjectTypeTabKey } from './';

describe('ducks - subjects-tab', () => {
  test('starts with no expanded rows and no remembered tab', () => {
    expect(subjectsTabReducer(undefined, {})).toEqual({ expandedSubjectTreeNodeIds: {}, subjectTypeTabKey: null });
  });

  test('remembers a row the user expanded', () => {
    expect(subjectsTabReducer(INITIAL_STATE, setSubjectTreeNodeExpanded('rangers', true)))
      .toEqual({ ...INITIAL_STATE, expandedSubjectTreeNodeIds: { rangers: true } });
  });

  test('forgets a row the user collapsed', () => {
    const state = { ...INITIAL_STATE, expandedSubjectTreeNodeIds: { 'rangers': true, 'rangers/north': true } };

    expect(subjectsTabReducer(state, setSubjectTreeNodeExpanded('rangers', false)))
      .toEqual({ ...INITIAL_STATE, expandedSubjectTreeNodeIds: { 'rangers/north': true } });
  });

  test('remembers the subject type tab the user opened', () => {
    expect(subjectsTabReducer(INITIAL_STATE, setSubjectTypeTabKey('vehicle')))
      .toEqual({ ...INITIAL_STATE, subjectTypeTabKey: 'vehicle' });
  });
});
