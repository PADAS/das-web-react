import chunk from 'lodash/chunk';

import { canShowTrackForSubject, isGearSubjectSubtype, subjectIsStatic } from '../../../utils/subjects';
import { fetchSubject } from '../../../ducks/subjects';

// The subjects list takes no ids, so each subject is a request of its own.
const FETCH_CONCURRENCY = 10;

// Gear is shown from the Gear tab, and fixed sensors draw no track.
const REASONS_BY_KIND = {
  gear: 'is fishing gear, shown in the Gear tab',
  missing: 'could not be loaded',
  trackless: 'has no track to show',
};

const canShowSubjectTrack = (subject) => !subjectIsStatic(subject) && !!canShowTrackForSubject(subject);

const findKind = (subject, needsTrack) => {
  if (!subject) return 'missing';

  if (isGearSubjectSubtype(subject)) return 'gear';

  return needsTrack && !canShowSubjectTrack(subject) ? 'trackless' : null;
};

const loadSubject = async (context, subjectStore, id) => {
  try {
    return subjectStore[id]?.last_position ? subjectStore[id] : await context.store.dispatch(fetchSubject(id));
  } catch {
    return null;
  }
};

const loadSubjects = async (context, ids, options = {}) => {
  const subjectStore = context.getState().data.subjectStore;
  const subjects = [];
  for (const idsBatch of chunk(ids, FETCH_CONCURRENCY)) {
    subjects.push(...await Promise.all(idsBatch.map((id) => loadSubject(context, subjectStore, id))));
  }

  const leftOutReasons = [];
  const usableSubjects = [];
  subjects.forEach((subject, index) => {
    const kind = findKind(subject, !!options.needsTrack);

    if (kind) {
      leftOutReasons.push(`subject ${ids[index]} ${REASONS_BY_KIND[kind]}`);
    } else {
      usableSubjects.push(subject);
    }
  });

  return { leftOutReasons, subjects: usableSubjects };
};

export default loadSubjects;
