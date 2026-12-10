import '../i18nForTests';
import i18next from 'i18next';

import {
  addTimeZoneToLabel,
  calcFriendlyDurationString,
  endOfToday,
  format,
  formatDateToLocalISO,
  formatEventSymbolDate,
  generateCurrentTimeZoneTitle,
  generateDaysAgoDate,
  generateMonthsAgoDate,
  generateWeeksAgoDate,
  getHoursAndMinutesString,
  getTimeInTimezone,
  getTimeZoneAbbreviation,
  getTimeZoneCity,
  getUserLocaleTime,
  isBrowserTimeZone,
  longTermDurationHumanizer,
  parseDisplayDateTime,
  resolveDurationHumanizerLanguage,
  setDisplayTimeZone,
  setSiteTimeZone,
  STANDARD_DATE_FORMAT,
} from './datetime';

describe('format dates', () => {
  const date = new Date('1993-12-20T07:30:00');

  test('formats given date using standard date format', () => {
    expect(format(date, STANDARD_DATE_FORMAT)).toBe('20 Dec 93 07:30');
  });

  test('formats given date using custom format', () => {
    expect(format(date, 'MMMM dd, YYYY')).toBe('December 20, 1993');
  });

  test('formats and locale given date', () => {
    i18next.language = 'es';
    expect(format(date, 'MMMM dd, YYYY')).toBe('diciembre 20, 1993');
  });

  test('converts date time iso string to time string based on America/Monterrey time zone', () => {
    const date = new Date('2025-02-21T03:00:07.940Z');
    expect( getTimeInTimezone( date, 'America/Monterrey') ).toBe('21:00');
  });

  test('converts date time iso string to time string based on America/Los_Angeles time zone', () => {
    const date = new Date('2025-02-21T21:41:14.677Z');
    expect( getTimeInTimezone( date, 'America/Los_Angeles') ).toBe('13:41');
  });

  test('converts date time iso string to time string based on Asia/Hong_Kong time zone', () => {
    const date = new Date('2025-02-21T21:41:14.677Z');
    expect( getTimeInTimezone( date, 'Asia/Hong_Kong') ).toBe('05:41');
  });

  test('converts date time iso string to time string based on Asia/Istanbul time zone', () => {
    const date = new Date('2025-02-21T21:41:14.677Z');
    expect( getTimeInTimezone( date, 'Asia/Istanbul') ).toBe('00:41');
  });

  test('converts date time iso string to time string based on Australia/Sydney time zone', () => {
    const date = new Date('2025-02-21T21:41:14.677Z');
    expect( getTimeInTimezone( date, 'Australia/Sydney') ).toBe('08:41');
  });

  test('converts date time iso string to time string based on Africa/Nairobi time zone', () => {
    const date = new Date('2025-02-21T21:41:14.677Z');
    expect( getTimeInTimezone( date, 'Africa/Nairobi') ).toBe('00:41');
  });

  test('converts date time iso string to time string based on the runtime time zone when given no time zone', () => {
    const date = new Date('2025-02-21T21:41:14.677Z');
    expect(getTimeInTimezone(date, null))
      .toBe(getTimeInTimezone(date, Intl.DateTimeFormat().resolvedOptions().timeZone));
  });

});

describe('resolveDurationHumanizerLanguage', () => {
  test('returns the bare language code for a language humanize-duration supports', () => {
    expect(resolveDurationHumanizerLanguage('es')).toBe('es');
  });

  test('strips the region suffix from a supported language', () => {
    expect(resolveDurationHumanizerLanguage('en-US')).toBe('en');
  });

  test('falls back to english for a language humanize-duration has no translation for', () => {
    expect(resolveDurationHumanizerLanguage('ne-NP')).toBe('en');
  });

  test('falls back to english when no language is given', () => {
    expect(resolveDurationHumanizerLanguage(undefined)).toBe('en');
  });
});

describe('longTermDurationHumanizer', () => {
  const TWO_DAYS_AND_THREE_HOURS = ((2 * 24) + 3) * 60 * 60 * 1000;

  const humanizeDuration = (duration, language = 'en-US') =>
    longTermDurationHumanizer(i18next.getFixedT(null, 'dates'), language)(duration);

  test('writes the two largest units out in words', () => {
    expect(humanizeDuration(TWO_DAYS_AND_THREE_HOURS)).toBe('2 days 3 hours');
  });

  test('leaves the seconds out', () => {
    expect(humanizeDuration((21 * 60 * 1000) + (40 * 1000))).toBe('21 minutes');
  });

  test('says a duration under a minute is less than one rather than no time at all', () => {
    expect(humanizeDuration(33 * 1000)).toBe('less than a minute');
  });

  test('writes the units in the language of the user', () => {
    expect(humanizeDuration(TWO_DAYS_AND_THREE_HOURS, 'es')).toBe('2 días 3 horas');
  });

  test('writes the units the app translates for a language the library does not support', () => {
    expect(humanizeDuration(TWO_DAYS_AND_THREE_HOURS, 'ne-NP')).toBe('2d 3h');
  });
});

describe('display time zone', () => {
  describe('when the module loads', () => {
    afterEach(() => {
      window.localStorage.removeItem('persist:userPreferences');
    });

    test('uses the time zone this browser saved', () => {
      window.localStorage.setItem(
        'persist:userPreferences',
        JSON.stringify({ displayTimeZone: JSON.stringify('Africa/Nairobi') })
      );

      jest.isolateModules(() => {
        expect(require('./datetime').getDisplayTimeZone()).toBe('Africa/Nairobi');
      });
    });

    test('uses the browser time zone when the saved preferences cannot be read', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      window.localStorage.setItem('persist:userPreferences', '{not json');

      jest.isolateModules(() => {
        expect(require('./datetime').getDisplayTimeZone()).toBeNull();
      });
      expect(console.warn).toHaveBeenCalledTimes(1);
    });

    test('uses the browser time zone when this browser saved none', () => {
      jest.isolateModules(() => {
        expect(require('./datetime').getDisplayTimeZone()).toBeNull();
      });
    });
  });

  beforeEach(() => {
    i18next.language = 'en-US';
    jest.useFakeTimers({ now: new Date('2026-03-01T03:00:00Z') });
    setDisplayTimeZone('America/Los_Angeles');
  });

  afterEach(() => {
    jest.useRealTimers();
    setDisplayTimeZone(null);
  });

  test('formats dates in the display time zone', () => {
    expect(format(new Date(), STANDARD_DATE_FORMAT)).toBe('28 Feb 26 19:00');
  });

  test('formats dates in the browser time zone when no display time zone is set', () => {
    setDisplayTimeZone(null);

    expect(format(new Date(), STANDARD_DATE_FORMAT)).toBe('01 Mar 26 03:00');
  });

  test('formats the date-time input value in the display time zone', () => {
    expect(formatDateToLocalISO(new Date())).toBe('2026-02-28T19:00');
  });

  test('formats the hours and minutes in the display time zone', () => {
    expect(getHoursAndMinutesString(new Date())).toBe('19:00');
  });

  test('formats the event symbol date in the display time zone', () => {
    expect(formatEventSymbolDate('2026-03-01T03:00:00Z')).toBe('28 Feb 26');
  });

  test('formats the locale time in the display time zone', () => {
    expect(getUserLocaleTime(new Date())).toBe('07:00 PM');
  });

  test('names the display time zone in the time zone title', () => {
    expect(generateCurrentTimeZoneTitle()).toBe('Date displayed in the America/Los_Angeles time zone');
  });

  test('reads a date-time without an offset as wall-clock time in the display time zone', () => {
    expect(parseDisplayDateTime('2026-02-28T19:00').toISOString()).toBe('2026-03-01T03:00:00.000Z');
  });

  test('keeps the instant of a date-time with an offset', () => {
    expect(parseDisplayDateTime('2026-02-28T19:00:00Z').toISOString()).toBe('2026-02-28T19:00:00.000Z');
  });

  test('starts the days ago at midnight in the display time zone', () => {
    expect(generateDaysAgoDate(0).toISOString()).toBe('2026-02-28T08:00:00.000Z');
    expect(generateDaysAgoDate(1).toISOString()).toBe('2026-02-27T08:00:00.000Z');
  });

  test('starts the weeks ago at midnight in the display time zone', () => {
    expect(generateWeeksAgoDate(1).toISOString()).toBe('2026-02-21T08:00:00.000Z');
  });

  test('starts the months ago at midnight in the display time zone', () => {
    expect(generateMonthsAgoDate(1).toISOString()).toBe('2026-01-28T08:00:00.000Z');
  });

  test('ends today at midnight in the display time zone', () => {
    expect(endOfToday().toISOString()).toBe('2026-03-01T07:59:59.999Z');
  });

  test('starts today when a clock change skips midnight in the display time zone', () => {
    jest.setSystemTime(new Date('2026-09-06T15:00:00Z'));
    setDisplayTimeZone('America/Santiago');

    expect(generateDaysAgoDate(0).toISOString()).toBe('2026-09-06T04:00:00.000Z');
  });

  test('counts the friendly duration from midnight in the display time zone', () => {
    expect(calcFriendlyDurationString(new Date('2026-02-28T05:00:00Z'))).toBe('2 days ago until now');
  });
});

describe('time zone names', () => {
  afterEach(() => {
    setDisplayTimeZone(null);
    setSiteTimeZone(null);
  });

  test('names a time zone by its city', () => {
    expect(getTimeZoneCity('America/Los_Angeles')).toBe('Los Angeles');
    expect(getTimeZoneCity('UTC')).toBe('UTC');
  });

  test('matches the browser time zone through its aliases', () => {
    expect(isBrowserTimeZone('UTC')).toBe(true);
    expect(isBrowserTimeZone('Etc/UTC')).toBe(true);
    expect(isBrowserTimeZone('America/Los_Angeles')).toBe(false);
  });

  test('adds no zone while the site time zone is unknown', () => {
    expect(addTimeZoneToLabel('Event Time')).toBe('Event Time');
  });

  test('adds no zone when the site and the browser share a time zone', () => {
    setSiteTimeZone('Etc/UTC');

    expect(addTimeZoneToLabel('Event Time')).toBe('Event Time');
  });

  test('adds the browser zone when the site zone differs and dates follow the browser', () => {
    setSiteTimeZone('America/Los_Angeles');

    expect(addTimeZoneToLabel('Event Time')).toBe('Event Time (UTC)');
  });

  test('adds the site zone for the date given, so summer dates read PDT', () => {
    setSiteTimeZone('America/Los_Angeles');
    setDisplayTimeZone('America/Los_Angeles');

    expect(addTimeZoneToLabel('Event Time', '2026-12-05T02:00:00Z')).toBe('Event Time (PST)');
    expect(getTimeZoneAbbreviation('2026-07-05T02:00:00Z')).toBe('PDT');
  });
});
