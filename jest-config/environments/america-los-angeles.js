// Runs a test file in the America/Los_Angeles time zone. Setting process.env.TZ
// inside a test changes only Jest's sandbox copy, not the Node process.
const FixedJSDOMEnvironment = require('jest-fixed-jsdom');

class LosAngelesEnvironment extends FixedJSDOMEnvironment {
  constructor(config, context) {
    const previousTimeZone = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    super(config, context);
    this.previousTimeZone = previousTimeZone;
  }

  async teardown() {
    if (this.previousTimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = this.previousTimeZone;
    }
    await super.teardown();
  }
}

module.exports = LosAngelesEnvironment;
