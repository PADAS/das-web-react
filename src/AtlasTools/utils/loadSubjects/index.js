import { canShowTrackForSubject, isGearSubjectSubtype, subjectIsStatic } from '../../../utils/subjects';
import { fetchSubject } from '../../../ducks/subjects';

// Gear is shown from the Gear tab, and fixed sensors draw no track.
const REASONS_BY_KIND = {
  gear: 'is fishing gear, shown in the Gear tab',
  missing: 'could not be loaded',
  trackless: 'has no track to show',
};

export const canShowSubjectTrack = (subject) => !subjectIsStatic(subject) && !!canShowTrackForSubject(subject);

const findKind = (subject, { needsTrack }) => {
  if (!subject) return 'missing';

  if (isGearSubjectSubtype(subject)) return 'gear';

  return needsTrack && !canShowSubjectTrack(subject) ? 'trackless' : null;
};

const loadSubjects = async (context, ids, { needsTrack = false } = {}) => {
  const subjectStore = context.getState().data.subjectStore;
  const subjects = await Promise.all(ids.map(async (id) => {
    try {
      return subjectStore[id]?.last_position ? subjectStore[id] : await context.store.dispatch(fetchSubject(id));
    } catch {
      return null;
    }
  }));

  const leftOutReasons = [];
  const usableSubjects = [];
  subjects.forEach((subject, index) => {
    const kind = findKind(subject, { needsTrack });

    if (kind) {
      leftOutReasons.push(`subject ${ids[index]} ${REASONS_BY_KIND[kind]}`);
    } else {
      usableSubjects.push(subject);
    }
  });

  return { leftOutReasons, subjects: usableSubjects };
};

export default loadSubjects;
