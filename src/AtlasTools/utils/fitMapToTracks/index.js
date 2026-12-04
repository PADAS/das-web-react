import { selectTrackTimeEnvelope } from '../../../selectors/tracks';
import { SUBJECT_ZOOM } from '../constants';

const FRAMED_TRACK_PADDING_PIXELS = 12;

const calcDrawnTrackCoordinates = (trackData, trackTimeEnvelope) => {
  const feature = trackData?.track?.features?.[0];
  const times = feature?.properties?.coordinateProperties?.times ?? [];
  const fromTime = new Date(trackTimeEnvelope.from).getTime();
  const untilTime = trackTimeEnvelope.until ? new Date(trackTimeEnvelope.until).getTime() : Infinity;

  return (feature?.geometry?.coordinates ?? []).filter((_, index) => {
    const time = times[index] ? new Date(times[index]).getTime() : null;

    return time === null || (time >= fromTime && time <= untilTime);
  });
};

const calcBbox = (coordinates) => coordinates.reduce(
  (bbox, coordinate) => [
    Math.min(bbox[0], coordinate[0]),
    Math.min(bbox[1], coordinate[1]),
    Math.max(bbox[2], coordinate[0]),
    Math.max(bbox[3], coordinate[1]),
  ],
  [Infinity, Infinity, -Infinity, -Infinity]
);

// A single subject is framed off its track's centre, so a step further out.
const fitMapToTracks = async (context, ids, { shouldFrameSingleSubject = false } = {}) => {
  const state = context.getState();
  const trackTimeEnvelope = selectTrackTimeEnvelope(state);
  const coordinates = ids.flatMap((id) => calcDrawnTrackCoordinates(state.data.tracks[id], trackTimeEnvelope));

  if (coordinates.length) {
    const bbox = calcBbox(coordinates);
    const cameraSession = context.beginCameraMove();

    if (shouldFrameSingleSubject && ids.length === 1) {
      const camera = coordinates.length > 1
        ? context.getEnvironment().map.cameraForBounds(
          [[bbox[0], bbox[1]], [bbox[2], bbox[3]]],
          {
            padding: {
              ...context.calcFramingPadding(),
              bottom: FRAMED_TRACK_PADDING_PIXELS,
              top: FRAMED_TRACK_PADDING_PIXELS,
            },
          }
        )
        : null;
      const zoom = camera ? Math.min(SUBJECT_ZOOM, camera.zoom - 1) : SUBJECT_ZOOM;

      await context.moveCamera(cameraSession, () => context.frameSubject(coordinates[0], zoom));
    } else {
      await context.moveCamera(cameraSession, () => context.fitBounds(bbox));
    }

    return true;
  }

  context.warn('no drawn track positions to move the map to');

  return false;
};

export default fitMapToTracks;
