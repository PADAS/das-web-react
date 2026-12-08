class CallAbortedError extends Error {
  constructor() {
    super('The call was given up on');

    this.name = 'CallAbortedError';
  }
}

export default CallAbortedError;
