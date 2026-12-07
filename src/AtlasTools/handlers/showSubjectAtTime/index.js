import { addPropsToGeoJsonByKey } from '../../../utils/map';
import { DAY_MS, TOOL_STATUSES } from '../../utils/constants';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import getSubjectIDsHiddenAfterReload from '../../utils/getSubjectIDsHiddenAfterReload';
import loadSubjects from '../../utils/loadSubjects';
import setTimeSliderAt from '../../utils/setTimeSliderAt';
import { showPopup } from '../../../ducks/popup';
import { showSubjectsForSession } from '../../../ducks/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

// A track lists its positions most recent first.
const findSubjectPositionAt = (trackData, time, since) => {
  const feature = trackData?.track?.features?.[0];
  const times = feature?.properties?.coordinateProperties?.times ?? [];
  const index = times.findIndex((positionTime) => new Date(positionTime) <= new Date(time));

  return index !== -1 && new Date(times[index]) >= new Date(since) ? feature.geometry.coordinates[index] : null;
};

// The map moves an open subject popup only when the slider's date changes,
// so it opens where the subject was rather than where the map draws it.
const showSubjectAtTime = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const loadedSubjects = await loadSubjects(context, [params.id], { needsTrack: true });
  if (!loadedSubjects.subjects.length) return context.refuse(loadedSubjects.leftOutReasons[0]);

  const now = Date.now();
  const momentTime = Math.min(new Date(params.time).getTime(), now);
  const moment = new Date(momentTime).toISOString();
  const dateRange = {
    lower: new Date(momentTime - DAY_MS).toISOString(),
    upper: new Date(Math.min(now, momentTime + DAY_MS)).toISOString(),
  };
  const rangeText = ` The date range the Events and Patrols filters share is ${dateRange.lower} to ${dateRange.upper}`
    + ' until the time slider closes or the page reloads.';

  const isHiddenAfterReload = getSubjectIDsHiddenAfterReload(context.getState()).includes(params.id);
  context.dispatch(showSubjectsForSession(params.id));
  await setTimeSliderAt(context.guardedStore, dateRange, moment);

  context.checkNotAborted();
  fetchTracksIfNecessary([params.id]);
  const isTrackLoaded = await context.waitForTracks([params.id]);

  if (!isTrackLoaded) {
    context.warn(`the track of subject ${params.id} did not load`);

    return toolResult(
      `Opened the time slider at ${moment}, but the track of subject ${params.id} did not load, so it is not shown.`
        + rangeText,
      TOOL_STATUSES.FAILED
    );
  }

  const position = findSubjectPositionAt(context.getState().data.tracks[params.id], moment, dateRange.lower);
  if (!position) {
    context.warn(`subject ${params.id} has no position in the day up to ${moment}`);

    return toolResult(
      `Opened the time slider at ${moment}, but subject ${params.id} has no recorded position in the day up to it.`
        + rangeText
    );
  }

  const properties = addPropsToGeoJsonByKey(loadedSubjects.subjects[0], 'last_position').last_position?.properties;
  const moved = context.moveCamera(() => context.frameSubject(position));
  context.dispatch(showPopup('subject', {
    coordinates: position,
    geometry: { coordinates: position, type: 'Point' },
    properties,
  }));
  await moved;

  return toolResult(
    `Showed subject ${params.id}${isHiddenAfterReload ? ' until the page reloads,' : ''} where it was at ${moment}, `
      + `with the time slider there.${rangeText}`
  );
};

export default showSubjectAtTime;
