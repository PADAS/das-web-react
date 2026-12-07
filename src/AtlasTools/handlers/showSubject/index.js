import { addPropsToGeoJsonByKey } from '../../../utils/map';
import { canShowTrackForSubject, subjectIsStatic } from '../../../utils/subjects';
import getSubjectIDsHiddenAfterReload from '../../utils/getSubjectIDsHiddenAfterReload';
import loadSubjects from '../../utils/loadSubjects';
import { pinSubjectTracks } from '../../../ducks/map-ui';
import { showPopup } from '../../../ducks/popup';
import { showSubjectsForSession } from '../../../ducks/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const showSubject = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const loadedSubjects = await loadSubjects(context, [params.id]);
  if (!loadedSubjects.subjects.length) return context.refuse(loadedSubjects.leftOutReasons[0]);

  const subject = loadedSubjects.subjects[0];
  const lastPosition = addPropsToGeoJsonByKey(subject, 'last_position').last_position;
  const feature = lastPosition?.type === 'FeatureCollection' ? lastPosition.features?.[0] : lastPosition;
  if (!feature?.geometry) return context.refuse(`subject ${params.id} has no known position`);

  const isHiddenAfterReload = getSubjectIDsHiddenAfterReload(context.getState()).includes(params.id);
  const closedText = context.closeTimeSlider();
  context.dispatch(showSubjectsForSession(params.id));

  const moved = context.moveCamera(() => context.frameSubject(feature.geometry.coordinates));
  context.dispatch(showPopup('subject', {
    coordinates: feature.geometry.coordinates,
    geometry: feature.geometry,
    properties: feature.properties,
  }));
  await moved;

  const text = isHiddenAfterReload
    ? `Showed subject ${params.id} until the page reloads, moved the map to its last known position `
      + 'and opened its popup'
    : `Moved the map to subject ${params.id} at its last known position and opened its popup`;
  if (!params.track) return toolResult(`${text}.${closedText}`);

  if (subjectIsStatic(subject) || !canShowTrackForSubject(subject)) {
    context.warn(`subject ${params.id} has no track to pin`);

    return toolResult(`${text}; it has no track to pin.${closedText}`);
  }

  context.dispatch(pinSubjectTracks(params.id));

  return toolResult(`${text}, and pinned its track.${closedText}`);
};

export default showSubject;
