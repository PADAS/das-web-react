import { selectTrackTimeEnvelope } from '../../../selectors/tracks';
import { SUBJECT_ZOOM } from '../constants';
import { TIME_SLIDER_ID } from '../../../constants';

// Flat and north up, as a fit to several tracks lands, so Mercator offsets
// are the pixel offsets the track lands at.
const FRAMED_TRACK_CAMERA = { bearing: 0, pitch: 0 };
export const FRAMED_TRACK_PADDING_PIXELS = 12;
const TILE_SIZE_PIXELS = 512;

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

// The slider's size and place change with the layout, so it is measured.
const calcTimeSliderInsetPixels = (context) => {
  const timeSliderRect = document.getElementById(TIME_SLIDER_ID)?.getBoundingClientRect();
  const mapRect = context.getEnvironment().map.getContainer().getBoundingClientRect();

  return timeSliderRect ? Math.max(0, mapRect.bottom - timeSliderRect.top) : 0;
};

const calcWorldPixel = (coordinate) => {
  const latitudeRadians = (coordinate[1] * Math.PI) / 180;

  return [
    (0.5 + coordinate[0] / 360) * TILE_SIZE_PIXELS,
    (0.5 - Math.log(Math.tan(Math.PI / 4 + latitudeRadians / 2)) / (2 * Math.PI)) * TILE_SIZE_PIXELS,
  ];
};

// The newest position lands off the visible map's centre, where a framed
// subject does.
const calcFramedTrackZoom = (context, coordinates, timeSliderInsetPixels) => {
  const mapRect = context.getEnvironment().map.getContainer().getBoundingClientRect();
  const padding = context.calcFramingPadding();
  const framedX = padding.left + (mapRect.width - padding.left - padding.right) / 2;
  const framedY = padding.top + (mapRect.height - padding.top - padding.bottom) / 2;
  const roomBelow = mapRect.height - padding.bottom - FRAMED_TRACK_PADDING_PIXELS - framedY;
  const newestWorldPixel = calcWorldPixel(coordinates[0]);

  const scale = coordinates.reduce((minScale, coordinate) => {
    const worldPixel = calcWorldPixel(coordinate);
    const offsetX = worldPixel[0] - newestWorldPixel[0];
    const offsetY = worldPixel[1] - newestWorldPixel[1];
    const roomX = offsetX < 0
      ? framedX - padding.left - FRAMED_TRACK_PADDING_PIXELS
      : mapRect.width - padding.right - FRAMED_TRACK_PADDING_PIXELS - framedX;
    // On a short map the open slider can cover all the room below.
    const roomY = offsetY < 0
      ? framedY - FRAMED_TRACK_PADDING_PIXELS
      : roomBelow - Math.min(timeSliderInsetPixels, roomBelow / 2);

    return Math.min(
      minScale,
      offsetX ? roomX / Math.abs(offsetX) : Infinity,
      offsetY ? roomY / Math.abs(offsetY) : Infinity
    );
  }, Infinity);

  const zoom = Math.log2(scale);

  // A map with no room for the track gives no finite zoom, which halts Mapbox.
  return Number.isFinite(zoom) ? Math.min(SUBJECT_ZOOM, zoom) : SUBJECT_ZOOM;
};

const fitMapToTracks = async (context, ids, options = {}) => {
  const state = context.getState();
  const trackTimeEnvelope = selectTrackTimeEnvelope(state);
  const coordinates = ids.flatMap((id) => calcDrawnTrackCoordinates(state.data.tracks[id], trackTimeEnvelope));

  if (coordinates.length) {
    const timeSliderInsetPixels = calcTimeSliderInsetPixels(context);

    if (options.shouldFrameSingleSubject && ids.length === 1) {
      await context.moveCamera(() => context.frameSubject(
        coordinates[0],
        calcFramedTrackZoom(context, coordinates, timeSliderInsetPixels),
        FRAMED_TRACK_CAMERA
      ));
    } else {
      await context.moveCamera(() => context.fitBounds(
        calcBbox(coordinates),
        { bottomInsetPixels: timeSliderInsetPixels }
      ));
    }

    return true;
  }

  context.warn('no drawn track positions to move the map to');

  return false;
};

export default fitMapToTracks;
