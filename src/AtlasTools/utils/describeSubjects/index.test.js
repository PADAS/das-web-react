import describeSubjects from './';

describe('AtlasTools - utils - describeSubjects', () => {
  test('names a single subject by its id', () => {
    expect(describeSubjects(['a1'])).toBe('subject a1');
  });

  test('counts several subjects', () => {
    expect(describeSubjects(['a1', 'b2', 'c3'])).toBe('3 subjects');
  });

  test('names each of several subjects by its id when asked to', () => {
    expect(describeSubjects(['a1', 'b2', 'c3'], { shouldNameEach: true })).toBe('subjects a1, b2 and c3');
  });
});
