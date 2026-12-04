import { DAY_MS, HOUR_MS } from '../constants';
import setTimeSliderAt from '../setTimeSliderAt';
import { setTimeSliderState } from '../../../ducks/timeslider';
import {
  setTrackLength,
  setTrackLengthOrigin,
  setTrackLengthOriginWhileTimeSliderIsOpen,
  TRACK_LENGTH_ORIGINS,
} from '../../../ducks/tracks';

const pluralizeDays = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;

// Track length only reaches back from now, so an earlier window needs the
// time slider; each change outlasts the call, so it is described.
const applyTrackWindow = async (context, params) => {
  if (!params.since) return '';

  const state = context.getState();
  const sinceTime = new Date(params.since).getTime();
  const untilTime = params.until ? new Date(params.until).getTime() : Date.now();

  if (Date.now() - untilTime <= HOUR_MS) {
    const days = Math.max(1, Math.ceil((Date.now() - sinceTime) / DAY_MS));
    const wasTimeSliderActive = state.view.timeSliderState.active;

    if (wasTimeSliderActive) context.dispatch(setTimeSliderState(false));
    context.dispatch(setTrackLengthOrigin(TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH));
    context.dispatch(setTrackLength(days));

    return ` Track Settings now show ${pluralizeDays(days)} of track`
      + `${wasTimeSliderActive ? ', and the time slider is closed' : ''}.`;
  }

  const trackSettings = state.view.trackSettings;
  const shouldSpanWindow = trackSettings.origin === TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH
    && untilTime - sinceTime > trackSettings.length * DAY_MS;

  if (shouldSpanWindow) {
    context.dispatch(setTrackLengthOriginWhileTimeSliderIsOpen(TRACK_LENGTH_ORIGINS.EVENT_FILTER));
  }
  await setTimeSliderAt(context.guardedStore, {
    dateRange: { lower: params.since, upper: params.until },
    virtualDate: params.until,
  });

  return ` The Events filter's date range is now ${params.since} to ${params.until}, with the time slider at its end`
    + (shouldSpanWindow
      ? '; while the slider is open, tracks span that range rather than the '
        + `${pluralizeDays(trackSettings.length)} of Track Settings.`
      : '.');
};

export default applyTrackWindow;
