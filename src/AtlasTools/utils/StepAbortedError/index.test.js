import StepAbortedError from './';

describe('AtlasTools - utils - StepAbortedError', () => {
  test('is an error named after its class', () => {
    const error = new StepAbortedError();

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('StepAbortedError');
    expect(error.message).toBe('The call was given up on');
  });
});
