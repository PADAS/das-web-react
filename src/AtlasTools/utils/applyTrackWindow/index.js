import { DAY_MS, HOUR_MS } from '../constants';
import { MAX_TRACK_LENGTH, setTrackSettingsForSession, TRACK_LENGTH_ORIGINS } from '../../../ducks/tracks';
import { selectTrackSettings } from '../../../selectors/tracks';
import setTimeSliderAt from '../setTimeSliderAt';

const pluralizeDays = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;

// Track length reaches back from now, up to its cap, so an earlier or longer
// window needs the time slider. Neither outlasts a reload, and both are said.
const applyTrackWindow = async (context, params) => {
  if (!params.since) return '';

  const now = Date.now();
  const sinceTime = new Date(params.since).getTime();
  const untilTime = params.until ? new Date(params.until).getTime() : now;
  const days = Math.max(1, Math.ceil((now - sinceTime) / DAY_MS));

  if (now - untilTime <= HOUR_MS && days <= MAX_TRACK_LENGTH) {
    const closedText = context.closeTimeSlider();
    context.dispatch(setTrackSettingsForSession({ length: days, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH }));

    return `${closedText} Tracks reach back ${pluralizeDays(days)}, leaving the user's own Track Settings as they `
      + 'were, until the user changes them, the time slider is next closed or the page reloads.';
  }

  const until = params.until ?? new Date(now).toISOString();
  const trackSettings = selectTrackSettings(context.getState());
  const shouldSpanWindow = trackSettings.origin === TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH
    && untilTime - sinceTime > trackSettings.length * DAY_MS;

  if (shouldSpanWindow) {
    context.dispatch(setTrackSettingsForSession({ origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER }));
  }
  await setTimeSliderAt(context.guardedStore, { lower: params.since, upper: until }, until);

  return ` Opened the time slider at ${until}, with the Events and Patrols date range at ${params.since} to ${until}`
    + (shouldSpanWindow ? ' and tracks spanning it' : '')
    + '; the date range and Track Settings give way to the user\'s own when the time slider closes, the page '
    + 'reloads or the user changes them.';
};

export default applyTrackWindow;
