import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const setEventsHeatmap = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.EVENTS)) return context.refuse('events are turned off on this site');

  const closedText = context.closeTimeSlider();
  // The map shows one heatmap at a time.
  if (params.on) context.dispatch(updateHeatmapSubjects([]));
  context.dispatch(setReportHeatmapVisibility(params.on));

  return toolResult(params.on
    ? `Turned the events heatmap on, in place of any subjects heatmap.${closedText}`
    : `Turned the events heatmap off.${closedText}`);
};

export default setEventsHeatmap;
