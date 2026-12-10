// Setting process.env.TZ inside a test changes only Jest's sandbox copy.
const FixedJSDOMEnvironment = require('jest-fixed-jsdom');

class TimeZoneEnvironment extends FixedJSDOMEnvironment {
  constructor(config, context) {
    const previousTimeZone = process.env.TZ;
    process.env.TZ = config.projectConfig.testEnvironmentOptions.timeZone;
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

module.exports = TimeZoneEnvironment;
