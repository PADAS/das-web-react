import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const setEventsHeatmap = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.EVENTS)) return context.refuse('events are turned off on this site');

  const timeSliderDate = context.getTimeSliderDate();
  const hiddenText = params.on && timeSliderDate
    ? ` The time slider is open at ${timeSliderDate}, so the heatmap leaves out events reported after it.`
    : '';

  // The map shows one heatmap at a time.
  if (params.on) context.dispatch(updateHeatmapSubjects([]));
  context.dispatch(setReportHeatmapVisibility(params.on));

  return toolResult(params.on
    ? `Turned the events heatmap on, in place of any subjects heatmap.${hiddenText}`
    : `Turned the events heatmap off.${hiddenText}`);
};

export default setEventsHeatmap;
