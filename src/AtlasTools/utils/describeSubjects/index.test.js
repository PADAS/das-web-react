import describeSubjects from './';

describe('AtlasTools - utils - describeSubjects', () => {
  test('names a single subject by its id', () => {
    expect(describeSubjects(['a1'])).toBe('subject a1');
  });

  test('counts several subjects', () => {
    expect(describeSubjects(['a1', 'b2', 'c3'])).toBe('3 subjects');
  });
});
