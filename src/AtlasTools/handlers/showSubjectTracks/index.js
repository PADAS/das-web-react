import applyTrackWindow from '../../utils/applyTrackWindow';
import describeSubjects from '../../utils/describeSubjects';
import fitMapToTracks from '../../utils/fitMapToTracks';
import loadSubjects from '../../utils/loadSubjects';
import { pinSubjectTracks } from '../../../ducks/map-ui';
import { showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const showSubjectTracks = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const loadedSubjects = await loadSubjects(context, params.ids, { needsTrack: true });
  if (!loadedSubjects.subjects.length) return context.refuse(loadedSubjects.leftOutReasons.join('; '));

  const ids = loadedSubjects.subjects.map((subject) => subject.id);
  const windowText = await applyTrackWindow(context, params);

  context.dispatch(showSubjectsFromAtlas(...ids));
  context.dispatch(pinSubjectTracks(...ids));

  await context.waitForTracks(ids);
  const isMoved = await fitMapToTracks(context, ids, { shouldFrameSingleSubject: true });

  const text = isMoved
    ? `Pinned the track of ${describeSubjects(ids)} and moved the map to it.`
    : `Pinned the track of ${describeSubjects(ids)}; it has no positions in the window to move the map to.`;
  const leftOutText = loadedSubjects.leftOutReasons.length
    ? ` Left out: ${loadedSubjects.leftOutReasons.join('; ')}.`
    : '';

  return toolResult(`${text}${windowText}${leftOutText}`);
};

export default showSubjectTracks;
