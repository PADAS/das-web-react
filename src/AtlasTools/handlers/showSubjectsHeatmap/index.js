import applyTrackWindow from '../../utils/applyTrackWindow';
import describeSubjects from '../../utils/describeSubjects';
import fitMapToTracks from '../../utils/fitMapToTracks';
import loadSubjects from '../../utils/loadSubjects';
import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const showSubjectsHeatmap = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const loadedSubjects = await loadSubjects(context, params.ids, { needsTrack: true });
  if (!loadedSubjects.subjects.length) return context.refuse(loadedSubjects.leftOutReasons.join('; '));

  const ids = loadedSubjects.subjects.map((subject) => subject.id);
  const windowText = await applyTrackWindow(context, params);

  // The map shows one heatmap at a time.
  context.dispatch(setReportHeatmapVisibility(false));
  context.dispatch(updateHeatmapSubjects(ids));

  await context.waitForTracks(ids);
  const isMoved = await fitMapToTracks(context, ids);

  const text = isMoved
    ? `Showed the heatmap of ${describeSubjects(ids)}, in place of any shown before, and moved the map to it.`
    : `Showed the heatmap of ${describeSubjects(ids)}, in place of any shown before; `
      + 'it has no positions in the window to move the map to.';
  const leftOutText = loadedSubjects.leftOutReasons.length
    ? ` Left out: ${loadedSubjects.leftOutReasons.join('; ')}.`
    : '';

  return toolResult(`${text}${windowText}${leftOutText}`);
};

export default showSubjectsHeatmap;
