import CallAbortedError from './';

describe('AtlasTools - utils - CallAbortedError', () => {
  test('is an error named after its class', () => {
    const error = new CallAbortedError();

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('CallAbortedError');
    expect(error.message).toBe('The call was given up on');
  });
});
