import describeSubjects from '../../utils/describeSubjects';
import listSubjects from '../../utils/listSubjects';
import { pinSubjectTracks } from '../../../ducks/map-ui';
import showSubjectTrackData from '../../utils/showSubjectTrackData';
import { showSubjectsForSession } from '../../../ducks/map-layer-filter';

const describeSessionShow = (ids, hiddenIds, subjectsByID) => {
  if (!hiddenIds.length) return '';
  if (hiddenIds.length === ids.length) {
    return `, showing ${ids.length === 1 ? 'it' : 'them'} on the map until the page reloads`;
  }

  return `, showing ${listSubjects(hiddenIds, subjectsByID)} on the map until the page reloads`;
};

const TRACKS_LAYER = {
  describe: (ids, hiddenIds, subjectsByID) => `Pinned the track of ${describeSubjects(ids)}`
    + describeSessionShow(ids, hiddenIds, subjectsByID),
  shouldFrameSingleSubject: true,
  show: (context, ids) => {
    context.dispatch(showSubjectsForSession(...ids));
    context.dispatch(pinSubjectTracks(...ids));
  },
};

const showSubjectTracks = (params, context) => showSubjectTrackData(context, params, TRACKS_LAYER);

export default showSubjectTracks;
