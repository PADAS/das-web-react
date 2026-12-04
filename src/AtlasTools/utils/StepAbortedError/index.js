class StepAbortedError extends Error {
  constructor() {
    super('The call was given up on');

    this.name = 'StepAbortedError';
  }
}

export default StepAbortedError;
