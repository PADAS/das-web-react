import applyTrackWindow from '../applyTrackWindow';
import fitMapToTracks from '../fitMapToTracks';
import { isTrackFetchNeeded } from '../../../utils/tracks';
import loadSubjects from '../loadSubjects';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import { TOOL_STATUSES } from '../constants';
import toolResult from '../toolResult';

// Draws the subjects' tracks as the given layer, over the call's window, and
// moves the map to what it draws once every track has loaded.
const showSubjectTrackData = async (context, params, layer) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const loadedSubjects = await loadSubjects(context, params.ids, { needsTrack: true });
  if (!loadedSubjects.subjects.length) return context.refuse(loadedSubjects.leftOutReasons.join('; '));

  const ids = loadedSubjects.subjects.map((subject) => subject.id);
  const windowText = await applyTrackWindow(context, params);

  layer.show(context, ids);

  const areTracksLoaded = await context.waitForTracks(ids);
  // A track stored from an earlier, shorter fetch is not the one asked for.
  const loadedIds = ids.filter((id) => !isTrackFetchNeeded(context.getState(), id));
  const isNoneLoaded = !loadedIds.length;
  const isMoved = !isNoneLoaded
    && await fitMapToTracks(context, loadedIds, { shouldFrameSingleSubject: layer.shouldFrameSingleSubject });
  const timeSliderDate = !params.since && context.getTimeSliderDate();

  let text;
  if (isNoneLoaded) {
    text = `${layer.describe(ids)}, but the tracks did not load, so the map did not move.`;
  } else if (!areTracksLoaded) {
    text = isMoved
      ? `${layer.describe(ids)}, and moved the map to the tracks that loaded; the others did not load in time.`
      : `${layer.describe(ids)}; the tracks that loaded have no positions to move the map to.`;
  } else if (isMoved) {
    text = `${layer.describe(ids)}, and moved the map to ${ids.length === 1 ? 'it' : 'them'}.`;
  } else {
    text = `${layer.describe(ids)}; ${ids.length === 1 ? 'it has' : 'they have'} no positions `
      + `${params.since ? 'in the window' : 'within the track length'} to move the map to.`;
  }
  const timeSliderText = timeSliderDate
    ? ` The time slider is open at ${timeSliderDate}, so the map leaves out positions after it.`
    : '';
  const leftOutText = loadedSubjects.leftOutReasons.length
    ? ` Left out: ${loadedSubjects.leftOutReasons.join('; ')}.`
    : '';

  return toolResult(
    `${text}${windowText}${timeSliderText}${leftOutText}`,
    isNoneLoaded ? TOOL_STATUSES.FAILED : TOOL_STATUSES.APPLIED
  );
};

export default showSubjectTrackData;
