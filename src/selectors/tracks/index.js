import { createSelector } from 'reselect';
import { differenceInCalendarDays, subDays } from 'date-fns';
import uniq from 'lodash/uniq';

import { getDisplayTimeZoneContext } from '../../utils/datetime';
import { TRACK_LENGTH_ORIGINS } from '../../ducks/tracks';

import {
  trimTrackDataToTimeRange,
  buildTrackSegments
} from '../../utils/tracks';
import { isGearSubjectSubtype } from '../../utils/subjects';

const selectEventFilterLowerDateRange = (state) => state.data.eventFilter.filter.date_range.lower;
const selectHeatmapSubjectIDs = (state) => state.view.heatmapSubjectIDs;
const selectIsTimeOfDayColoringActive = (state) => state.view.trackSettings.isTimeOfDayColoringActive;
const selectSubjectTrackState = (state) => state.view.subjectTrackState;
const selectTimeOfDayTimeZone = (state) => state.view.trackSettings.timeOfDayTimeZone;
const selectTimeSliderState = (state) => state.view.timeSliderState;
const selectTracks = (state) => state.data.tracks;
const selectSubjectStore = (state) => state.data.subjectStore;
const selectStoredTrackSettings = (state) => state.view.trackSettings;

// A length or origin set for the session shows over the user's own.
export const selectTrackSettings = createSelector(
  [selectStoredTrackSettings],
  (trackSettings) => ({ ...trackSettings, ...trackSettings.sessionLengthAndOrigin })
);

const selectTrackSettingsLength = (state) => selectTrackSettings(state).length;
const selectTrackSettingsOrigin = (state) => selectTrackSettings(state).origin;

const selectTrackLengthInDays = createSelector(
  [selectEventFilterLowerDateRange, selectTrackSettingsLength, selectTrackSettingsOrigin],
  (eventFilterLowerDateRange, trackSettingsLength, trackSettingsOrigin) =>
    // Get the track length in days depending on the origin set in the track settings.
    trackSettingsOrigin === TRACK_LENGTH_ORIGINS.EVENT_FILTER
      ? differenceInCalendarDays(new Date(), new Date(eventFilterLowerDateRange), { in: getDisplayTimeZoneContext() })
      : trackSettingsLength,
);

export const selectTrackTimeEnvelope = createSelector(
  [selectEventFilterLowerDateRange, selectTimeSliderState, selectTrackLengthInDays],
  (eventFilterLowerDateRange, timeSliderState, trackLengthInDays) => {
    // Substract the days of the track length from now to get the start date.
    const trackLengthStartFromNow = new Date(
      subDays(new Date(), trackLengthInDays, { in: getDisplayTimeZoneContext() })
    );
    if (timeSliderState.active) {
      if (timeSliderState.virtualDate) {
        // If the time slider is active with a virtual date we substract the days of the track length from the virtual
        // date.
        const trackLengthStartFromVirtualDate = new Date(
          subDays(timeSliderState.virtualDate, trackLengthInDays, { in: getDisplayTimeZoneContext() })
        );
        // The envelope is from whatever is more recent, the lower range of the event date filter or the track length
        // start from the virtual date, until the virtual date.
        return {
          from: new Date(Math.max(trackLengthStartFromVirtualDate, new Date(eventFilterLowerDateRange))),
          until: timeSliderState.virtualDate,
        };
      }
      // If the time slider is active but there is no virtual date the envelope is from whatever is more recent, the
      // lower range of the event date filter or the track length start from now, until now.
      return {
        from: new Date(Math.max(trackLengthStartFromNow, new Date(eventFilterLowerDateRange))),
        until: null,
      };
    }
    // If the time slider is not active, the envelope is from the track length start from now until now.
    return { from: trackLengthStartFromNow, until: null };
  });

// Everything reading these lists takes the subject a track belongs to from its
// line, so one fetched with no positions has nothing to be listed under.
const hasTrackFeature = (trackData) => !!trackData?.track?.features?.[0];

/** Heatmap track payloads: skips ropeless-gear subjects (handled on GearLayer). */
const selectHeatmapSubjectTracks = createSelector(
  [selectHeatmapSubjectIDs, selectTracks, selectSubjectStore],
  (heatmapSubjectIDs, tracks, subjectStore) => {
    const heatmapSubjectTracks = [];
    heatmapSubjectIDs.forEach((subjectId) => {
      const subject = subjectStore?.[subjectId];
      if (subject && isGearSubjectSubtype(subject)) return;
      if (hasTrackFeature(tracks[subjectId])) {
        heatmapSubjectTracks.push(tracks[subjectId]);
      }
    });

    return heatmapSubjectTracks;
  }
);

export const selectHeatmapSubjectTracksTrimmedToTrackTimeEnvelope = createSelector(
  [selectHeatmapSubjectTracks, selectTrackTimeEnvelope],
  (heatmapSubjectTracks, trackTimeEnvelope) => heatmapSubjectTracks.map(
    // Trim each heatmap subject tracks to the track time envelope.
    (subjectTracks) => trimTrackDataToTimeRange(subjectTracks, trackTimeEnvelope.from, trackTimeEnvelope.until)
  )
);

/** Visible/pinned subject tracks: skips ropeless-gear subjects. */
const selectSubjectShownTracks = createSelector(
  [selectSubjectTrackState, selectTracks, selectSubjectStore],
  (subjectTrackState, tracks, subjectStore) => {
    const subjectTracks = [];
    uniq([...subjectTrackState.pinned, ...subjectTrackState.visible]).forEach((subjectId) => {
      const subject = subjectStore?.[subjectId];
      if (subject && isGearSubjectSubtype(subject)) return;
      if (hasTrackFeature(tracks[subjectId])) {
        subjectTracks.push(tracks[subjectId]);
      }
    });
    return subjectTracks;
  }
);

export const selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod = createSelector(
  [selectSubjectShownTracks, selectTrackTimeEnvelope, selectIsTimeOfDayColoringActive, selectTimeOfDayTimeZone],
  (subjectShownTracks, trackTimeEnvelope, isTimeOfDayColoringActive, timeOfDayTimeZone) => subjectShownTracks.map(
    (subjectTrack) => {
      // Trim the subject track to the track time envelope.
      const trimmedTrackData = trimTrackDataToTimeRange(
        subjectTrack,
        trackTimeEnvelope.from,
        trackTimeEnvelope.until
      );

      // If the time of day coloring is active, build the track segments.
      return isTimeOfDayColoringActive
        ? {
          ...trimmedTrackData,
          trackSegments: buildTrackSegments(trimmedTrackData.track, timeOfDayTimeZone)
        }
        : trimmedTrackData;
    }
  )
);
