import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const setEventsHeatmap = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.EVENTS)) return context.refuse('events are turned off on this site');

  // The map shows one heatmap at a time.
  if (params.on) context.dispatch(updateHeatmapSubjects([]));
  context.dispatch(setReportHeatmapVisibility(params.on));

  return toolResult(params.on
    ? 'Turned the events heatmap on, in place of any subjects heatmap.'
    : 'Turned the events heatmap off.');
};

export default setEventsHeatmap;
