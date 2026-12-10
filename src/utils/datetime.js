import {
  formatDistance,
  subMonths,
  subWeeks,
  subDays,
  startOfDay,
  endOfDay,
  format as formatDate,
  isFuture,
  parseISO,
} from 'date-fns';
import humanizeDuration from 'humanize-duration';
import { tz } from '@date-fns/tz';
import i18next from 'i18next';
import pluralize from 'pluralize';

import dateLocales from './locales';

export const EVENT_SYMBOL_DATE_FORMAT = 'dd MMM yy';

export const SHORT_TIME_FORMAT = 'HH:mm';
export const STANDARD_DATE_FORMAT = 'dd MMM yy HH:mm';

export const SHORTENED_DATE_FORMAT = STANDARD_DATE_FORMAT.replace(' HH:mm', '');

export const getCurrentLocale = (i18nLanguage = i18next.language) => dateLocales[i18nLanguage];

const PERSISTED_USER_PREFERENCES_KEY = 'persist:userPreferences';

// Modules build default date ranges at import, before the store rehydrates.
const readPersistedDisplayTimeZone = () => {
  try {
    const persistedDisplayTimeZone = JSON.parse(
      window.localStorage.getItem(PERSISTED_USER_PREFERENCES_KEY) ?? '{}'
    ).displayTimeZone;

    return persistedDisplayTimeZone ? JSON.parse(persistedDisplayTimeZone) : null;
  } catch (error) {
    console.warn('error reading the saved display time zone', error);
    return null;
  }
};

// Code outside React reads this, so changing it needs a page reload.
let displayTimeZone = readPersistedDisplayTimeZone();

export const setDisplayTimeZone = (timeZone) => {
  displayTimeZone = timeZone ?? null;
};

export const getDisplayTimeZone = () => displayTimeZone;

export const getBrowserTimeZone = () => window.Intl.DateTimeFormat().resolvedOptions().timeZone;

let siteTimeZone = null;

export const setSiteTimeZone = (timeZone) => {
  siteTimeZone = timeZone ?? null;
};

// America/Los_Angeles reads as Los Angeles.
export const getTimeZoneCity = (timeZone) => timeZone.split('/').pop().replaceAll('_', ' ');

// Aliases such as US/Pacific and America/Los_Angeles resolve to one name.
const getCanonicalTimeZone = (timeZone) => new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions().timeZone;

export const isBrowserTimeZone = (timeZone) => getCanonicalTimeZone(timeZone) === getCanonicalTimeZone(getBrowserTimeZone());

// A short zone name such as PST, or an offset such as GMT+3 where the language has no name.
export const formatTimeZoneAbbreviation = (timeZone, date) => {
  const parsedDate = date ? new Date(date) : new Date();

  return new Intl.DateTimeFormat(i18next.language, { timeZone, timeZoneName: 'short' })
    .formatToParts(dateIsValid(parsedDate) ? parsedDate : new Date())
    .find(({ type }) => type === 'timeZoneName').value;
};

// A short zone name such as PST, only when the site and the browser zones differ. The date picks PST or PDT.
export const getTimeZoneAbbreviation = (date) => {
  if (!siteTimeZone || isBrowserTimeZone(siteTimeZone)) {
    return null;
  }

  return formatTimeZoneAbbreviation(displayTimeZone ?? getBrowserTimeZone(), date);
};

// Event Time reads as Event Time (PST).
export const addTimeZoneToLabel = (label, date) => {
  const timeZoneAbbreviation = getTimeZoneAbbreviation(date);

  return timeZoneAbbreviation ? `${label} (${timeZoneAbbreviation})` : label;
};

// A date-fns context for the display time zone; none means the browser's own.
export const getDisplayTimeZoneContext = () => (displayTimeZone ? tz(displayTimeZone) : undefined);

export const format = (date, format) => formatDate(date, format, {
  in: getDisplayTimeZoneContext(),
  locale: getCurrentLocale(),
  useAdditionalDayOfYearTokens: true,
  useAdditionalWeekYearTokens: true,
});

// Reads a date-time without an offset as wall-clock time in the display time zone.
export const parseDisplayDateTime = (dateString) => new Date(
  parseISO(dateString, { in: getDisplayTimeZoneContext() })
);

export const dateIsValid = (date) => date instanceof Date && !isNaN(date.valueOf());

export const calcFriendlyDurationString = (from, until) => {
  const locale = getCurrentLocale();
  const startOfDayOptions = { in: getDisplayTimeZoneContext() };
  const t = i18next.getFixedT(null, 'utils', 'calcFriendlyDurationString');

  if (!from && !until) {
    return t('monthAgo');
  }

  if (!until){
    return t('untilNow', {
      date: formatDistance(startOfDay(from, startOfDayOptions), new Date(), { locale })
    });
  }

  if (!from){
    return t('monthAgoUntilNow', {
      date: formatDistance(startOfDay(until, startOfDayOptions), new Date(), { locale })
    });
  }

  const untilIsFuture = isFuture(until);
  const untilDate = untilIsFuture ? new Date(until) : startOfDay(new Date(until), startOfDayOptions);

  return t(untilIsFuture ? 'someAgoFromNow' : 'someAgo', {
    from: formatDistance(startOfDay(from, startOfDayOptions), new Date(), { locale }),
    until: formatDistance(untilDate, new Date(), { locale })
  });
};

export const generateDaysAgoDate = (daysAgo = 1) => {
  const options = { in: getDisplayTimeZoneContext() };

  return new Date(startOfDay(subDays(new Date(), daysAgo, options), options));
};

export const generateWeeksAgoDate = (weeksAgo = 1) => {
  const options = { in: getDisplayTimeZoneContext() };

  return new Date(startOfDay(subWeeks(new Date(), weeksAgo, options), options));
};

export const generateMonthsAgoDate = (monthsAgo = 1) => {
  const options = { in: getDisplayTimeZoneContext() };

  return new Date(startOfDay(subMonths(new Date(), monthsAgo, options), options));
};

export const endOfToday = () => new Date(endOfDay(new Date(), { in: getDisplayTimeZoneContext() }));

export const formatEventSymbolDate = (dateString) => format(new Date(dateString), EVENT_SYMBOL_DATE_FORMAT);

export const generateCurrentTimeZoneTitle = () => {
  const t = i18next.getFixedT(null, 'utils');

  return t('currentTimeZoneTitle', { timeZone: displayTimeZone ?? getBrowserTimeZone() });
};

export const getHoursAndMinutesString = (date) => (date ? format(new Date(date), SHORT_TIME_FORMAT) : '');

const MINUTE_IN_MILLISECONDS = 60 * 1000;

const DEFAULT_HUMANIZED_DURATION_PROPS = {
  delimiter: ' ',
  maxDecimalPoints: 0,
};
export const HUMANIZED_DURATION_CONFIGS = {
  FULL_FORMAT: (language = 'en') => ({
    ...DEFAULT_HUMANIZED_DURATION_PROPS,
    language,
    largest: 2,
    units: ['y', 'mo', 'd', 'h', 'm', 's'],
  }),
  MINUTES_ONLY: (minutesLabel) => ({ // 'minute'
    ...DEFAULT_HUMANIZED_DURATION_PROPS,
    language: 'minutes_only',
    languages: {
      minutes_only: {
        m: (n) => pluralize(minutesLabel, n),
      },
    },
    largest: 2,
    units: ['m'],
    spacer: ' ',
  }),
  ABBREVIATED_FORMAT: (abbreviations) => ({
    ...DEFAULT_HUMANIZED_DURATION_PROPS,
    language: 'abbreviated',
    languages: {
      abbreviated: abbreviations,
    },
    largest: 2,
    units: ['y', 'mo', 'w', 'd', 'h', 'm', 's'],
    spacer: '',
  }),
  LONG_TERM_FULL_FORMAT: (language = 'en') => ({
    ...DEFAULT_HUMANIZED_DURATION_PROPS,
    language,
    largest: 2,
    units: ['y', 'mo', 'w', 'd', 'h', 'm'],
  }),
  LONG_TERM_ABRREVIATED: (abbreviations) => ({
    ...DEFAULT_HUMANIZED_DURATION_PROPS,
    language: 'long_term',
    languages: {
      long_term: abbreviations,
    },
    largest: 2,
    units: ['y', 'mo', 'w', 'd', 'h', 'm'],
    spacer: '',
  })
};

export const durationHumanizer = (config = HUMANIZED_DURATION_CONFIGS.FULL_FORMAT()) =>
  humanizeDuration.humanizer(config);

// `t` must be bound to the `dates` namespace.
export const longTermAbbreviatedDurationHumanizer = (t) => durationHumanizer(
  HUMANIZED_DURATION_CONFIGS.LONG_TERM_ABRREVIATED({
    d: () => t('timeUnitAbbreviations.day'),
    h: () => t('timeUnitAbbreviations.hour'),
    m: () => t('timeUnitAbbreviations.minute'),
    mo: () => t('timeUnitAbbreviations.month'),
    w: () => t('timeUnitAbbreviations.week'),
    y: () => t('timeUnitAbbreviations.year'),
  })
);

const SUPPORTED_DURATION_HUMANIZER_LANGUAGES = humanizeDuration.getSupportedLanguages();

export const resolveDurationHumanizerLanguage = (i18nLanguage) => {
  const baseLanguage = i18nLanguage?.split('-')[0];

  return SUPPORTED_DURATION_HUMANIZER_LANGUAGES.includes(baseLanguage) ? baseLanguage : 'en';
};

// `t` must be bound to the `dates` namespace.
export const longTermDurationHumanizer = (t, i18nLanguage) => {
  const baseLanguage = i18nLanguage?.split('-')[0];
  // A language the library lacks keeps the units the app translates itself.
  const humanizeLongTermDuration = SUPPORTED_DURATION_HUMANIZER_LANGUAGES.includes(baseLanguage)
    ? durationHumanizer(HUMANIZED_DURATION_CONFIGS.LONG_TERM_FULL_FORMAT(baseLanguage))
    : longTermAbbreviatedDurationHumanizer(t);

  // Whole minutes alone would read a duration under one as no time at all.
  return (duration) => duration < MINUTE_IN_MILLISECONDS
    ? t('lessThanAMinuteDurationLabel')
    : humanizeLongTermDuration(duration);
};

export const getUserLocaleTime = (date = new Date()) => date.toLocaleTimeString(
  i18next.language,
  { hour: '2-digit', minute: '2-digit', timeZone: displayTimeZone ?? undefined }
);

export const isGreaterThan = (date1, date2) => date1.getTime() > date2.getTime();

export const formatDateToLocalISO = (date) => format(date, 'yyyy-MM-dd\'T\'HH:mm');

export const shouldUse12HourFormat = (locale) => {
  const dateTimeFormatter = new Intl.DateTimeFormat(locale, { hour: 'numeric' });
  const dateTimeOptions = dateTimeFormatter.resolvedOptions();

  // Hour cycles where 12 hour format should be used.
  return dateTimeOptions.hourCycle === 'h12' || dateTimeOptions.hourCycle === 'h11';
};

export const getTimeInTimezone = (date, timeZone) => new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  // Intl reads a formatter given no time zone as the runtime's own, which is
  // what a time zone nobody has chosen yet means, but it rejects a null.
  timeZone: timeZone ?? undefined,
}).format(date);

