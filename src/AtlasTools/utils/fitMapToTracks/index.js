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

// The newest position lands where a framed subject does, off the visible
// map's centre, so the zoom fits the track into the room on each side of it.
const calcFramedTrackZoom = (context, coordinates) => {
  const map = context.getEnvironment().map;
  const mapRect = map.getContainer().getBoundingClientRect();
  const padding = context.calcFramingPadding();
  const framedX = padding.left + (mapRect.width - padding.left - padding.right) / 2;
  const framedY = padding.top + (mapRect.height - padding.top - padding.bottom) / 2;
  const newestPixel = map.project(coordinates[0]);

  const scale = coordinates.reduce((minScale, coordinate) => {
    const pixel = map.project(coordinate);
    const offsetX = pixel.x - newestPixel.x;
    const offsetY = pixel.y - newestPixel.y;
    const roomX = offsetX < 0
      ? framedX - padding.left - FRAMED_TRACK_PADDING_PIXELS
      : mapRect.width - padding.right - FRAMED_TRACK_PADDING_PIXELS - framedX;
    const roomY = offsetY < 0
      ? framedY - FRAMED_TRACK_PADDING_PIXELS
      : mapRect.height - padding.bottom - FRAMED_TRACK_PADDING_PIXELS - framedY;

    return Math.min(
      minScale,
      offsetX ? roomX / Math.abs(offsetX) : Infinity,
      offsetY ? roomY / Math.abs(offsetY) : Infinity
    );
  }, Infinity);

  return Math.min(SUBJECT_ZOOM, map.getZoom() + Math.log2(scale));
};

const fitMapToTracks = async (context, ids, options = {}) => {
  const state = context.getState();
  const trackTimeEnvelope = selectTrackTimeEnvelope(state);
  const coordinates = ids.flatMap((id) => calcDrawnTrackCoordinates(state.data.tracks[id], trackTimeEnvelope));

  if (coordinates.length) {
    if (options.shouldFrameSingleSubject && ids.length === 1) {
      await context.moveCamera(() => context.frameSubject(coordinates[0], calcFramedTrackZoom(context, coordinates)));
    } else {
      await context.moveCamera(() => context.fitBounds(calcBbox(coordinates)));
    }

    return true;
  }

  context.warn('no drawn track positions to move the map to');

  return false;
};

export default fitMapToTracks;
