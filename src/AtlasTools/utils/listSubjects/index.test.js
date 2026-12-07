import listSubjects from './';

describe('AtlasTools - utils - listSubjects', () => {
  const subjectStore = { 'subject-1': { name: 'Elephant 1' }, 'subject-2': { name: 'Elephant 2' } };

  test('names a subject the store knows, beside its id', () => {
    expect(listSubjects(['subject-1'], subjectStore)).toBe('Elephant 1 (subject subject-1)');
  });

  test('gives the id of a subject the store does not know', () => {
    expect(listSubjects(['subject-3'], subjectStore)).toBe('subject subject-3');
  });

  test('joins several subjects with commas and a last "and"', () => {
    expect(listSubjects(['subject-1', 'subject-2', 'subject-3'], subjectStore))
      .toBe('Elephant 1 (subject subject-1), Elephant 2 (subject subject-2) and subject subject-3');
  });
});
