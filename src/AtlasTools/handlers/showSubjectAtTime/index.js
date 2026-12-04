import { addPropsToGeoJsonByKey } from '../../../utils/map';
import { DAY_MS } from '../../utils/constants';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import loadSubjects from '../../utils/loadSubjects';
import setTimeSliderAt from '../../utils/setTimeSliderAt';
import { showPopup } from '../../../ducks/popup';
import { showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

// A track lists its positions most recent first.
const findSubjectPositionAt = (trackData, time) => {
  const feature = trackData?.track?.features?.[0];
  const times = feature?.properties?.coordinateProperties?.times ?? [];
  const index = times.findIndex((positionTime) => new Date(positionTime) <= new Date(time));

  return index === -1 ? null : feature.geometry.coordinates[index];
};

// The map moves an open subject popup only when the slider's date changes,
// so it opens where the subject was rather than where the map draws it.
const showSubjectAtTime = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const loadedSubjects = await loadSubjects(context, [params.id], { needsTrack: true });
  if (!loadedSubjects.subjects.length) return context.refuse(loadedSubjects.leftOutReasons[0]);

  const now = Date.now();
  const momentTime = Math.min(new Date(params.time).getTime(), now);
  const moment = new Date(momentTime).toISOString();
  const dateRange = {
    lower: new Date(momentTime - DAY_MS).toISOString(),
    upper: new Date(Math.min(now, momentTime + DAY_MS)).toISOString(),
  };
  const rangeText = ` The Events filter's date range is now ${dateRange.lower} to ${dateRange.upper}.`;

  context.dispatch(showSubjectsFromAtlas(params.id));
  await setTimeSliderAt(context.guardedStore, { dateRange, virtualDate: moment });

  context.checkNotAborted();
  fetchTracksIfNecessary([params.id]);
  const isTrackLoaded = await context.waitForTracks([params.id]);

  const position = isTrackLoaded ? findSubjectPositionAt(context.getState().data.tracks[params.id], moment) : null;
  if (!position) {
    context.warn(`subject ${params.id} has no position at or before ${moment}`);

    return toolResult(
      `Opened the time slider at ${moment}, but subject ${params.id} has no recorded position at or before it.`
        + rangeText
    );
  }

  const properties = addPropsToGeoJsonByKey(loadedSubjects.subjects[0], 'last_position').last_position?.properties;
  const moved = context.moveCamera(context.beginCameraMove(), () => context.frameSubject(position));
  context.dispatch(showPopup('subject', {
    coordinates: position,
    geometry: { coordinates: position, type: 'Point' },
    properties,
  }));
  await moved;

  return toolResult(`Showed subject ${params.id} where it was at ${moment}, with the time slider there.${rangeText}`);
};

export default showSubjectAtTime;
