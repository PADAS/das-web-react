import applyTrackWindow from '../applyTrackWindow';
import fitMapToTracks from '../fitMapToTracks';
import loadSubjects from '../loadSubjects';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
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

  await context.waitForTracks(ids);
  const isMoved = await fitMapToTracks(context, ids, { shouldFrameSingleSubject: layer.shouldFrameSingleSubject });

  const text = isMoved
    ? `${layer.describe(ids)}, and moved the map to ${ids.length === 1 ? 'it' : 'them'}.`
    : `${layer.describe(ids)}; it has no positions in the window to move the map to.`;
  const leftOutText = loadedSubjects.leftOutReasons.length
    ? ` Left out: ${loadedSubjects.leftOutReasons.join('; ')}.`
    : '';

  return toolResult(`${text}${windowText}${leftOutText}`);
};

export default showSubjectTrackData;
