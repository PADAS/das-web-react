import describeSubjects from '../../utils/describeSubjects';
import { pinSubjectTracks } from '../../../ducks/map-ui';
import showSubjectTrackData from '../../utils/showSubjectTrackData';
import { showSubjectsForSession } from '../../../ducks/map-layer-filter';

const TRACKS_LAYER = {
  describe: (ids) => `Pinned the track of ${describeSubjects(ids)}`,
  shouldFrameSingleSubject: true,
  show: (context, ids) => {
    context.dispatch(showSubjectsForSession(...ids));
    context.dispatch(pinSubjectTracks(...ids));
  },
};

const showSubjectTracks = (params, context) => showSubjectTrackData(context, params, TRACKS_LAYER);

export default showSubjectTracks;
