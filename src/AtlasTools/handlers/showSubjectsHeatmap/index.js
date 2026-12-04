import describeSubjects from '../../utils/describeSubjects';
import { setReportHeatmapVisibility, updateHeatmapSubjects } from '../../../ducks/map-ui';
import showSubjectTrackData from '../../utils/showSubjectTrackData';

const HEATMAP_LAYER = {
  describe: (ids) => `Showed the heatmap of ${describeSubjects(ids)}, in place of any shown before`,
  shouldFrameSingleSubject: false,
  // The map shows one heatmap at a time.
  show: (context, ids) => {
    context.dispatch(setReportHeatmapVisibility(false));
    context.dispatch(updateHeatmapSubjects(ids));
  },
};

const showSubjectsHeatmap = (params, context) => showSubjectTrackData(context, params, HEATMAP_LAYER);

export default showSubjectsHeatmap;
