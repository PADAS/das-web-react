import describeSubjects from '../../utils/describeSubjects';
import { pinSubjectTracks } from '../../../ducks/map-ui';
import showSubjectTrackData from '../../utils/showSubjectTrackData';
import { showSubjectsForSession } from '../../../ducks/map-layer-filter';

const describeSessionShow = (ids, hiddenIds) => {
  if (!hiddenIds.length) return '';
  if (hiddenIds.length === ids.length) {
    return `, showing ${ids.length === 1 ? 'it' : 'them'} on the map until the page reloads`;
  }

  return `, showing ${describeSubjects(hiddenIds, { shouldNameEach: true })} on the map until the page reloads`;
};

const TRACKS_LAYER = {
  describe: (ids, hiddenIds) => `Pinned the track of ${describeSubjects(ids)}${describeSessionShow(ids, hiddenIds)}`,
  shouldFrameSingleSubject: true,
  show: (context, ids) => {
    context.dispatch(showSubjectsForSession(...ids));
    context.dispatch(pinSubjectTracks(...ids));
  },
};

const showSubjectTracks = (params, context) => showSubjectTrackData(context, params, TRACKS_LAYER);

export default showSubjectTracks;
