import { bearing, explode, featureCollection, length, lineString } from '@turf/turf';
import isEqual from 'react-fast-compare';
import { CancelToken } from 'axios';
import {
  subDays,
  startOfDay,
  isEqual as isEqualDate
} from 'date-fns';

import cloneDeep from 'lodash/cloneDeep';
import merge from 'lodash/merge';

import store from '../store';
import { TRACK_LENGTH_ORIGINS, fetchTracks } from '../ducks/tracks';
import { selectTrackSettings } from '../selectors/tracks';
import { removeNullAndUndefinedValuesFromObject } from './objects';
import { COLOR_TOKENS } from './colors';
import { getTimeInTimezone } from './datetime';
import { TIME_OF_DAY_PERIODS } from '../constants';

const MAX_ABSOLUTE_LONGITUDE = 180;
const WORLD_TOTAL_LONGITUDE = 360;
const MAX_MINUTES_PER_DAY = 1440;

const EMPTY_TIMES = [];

// Helper function to fix antimeridian crossing for a coordinate array
export const fixAntimeridianCrossing = (featCollection) => {
  if (!featCollection?.features?.length) return featCollection;

  const adjustCoordinatesForCrossing = (coordinates) => {
    return coordinates.reduce((accumulator, coordinate, index) => {
      let fixedCoordinate = coordinate;
      if (index !== 0) {
        const longitudeDifference = coordinate[0] - accumulator.at(-1)[0];

        if (longitudeDifference > MAX_ABSOLUTE_LONGITUDE) {
          fixedCoordinate = [coordinate[0] - WORLD_TOTAL_LONGITUDE, coordinate[1]];
        }

        if (longitudeDifference < -MAX_ABSOLUTE_LONGITUDE) {
          fixedCoordinate = [coordinate[0] + WORLD_TOTAL_LONGITUDE, coordinate[1]];
        }
      }

      accumulator.push(fixedCoordinate);
      return accumulator;
    }, []);
  };

  const processGeometry = (geometry) => {
    if (!geometry?.coordinates) return geometry;

    const { type, coordinates } = geometry;


    switch (type) {
    case 'LineString':
      return {
        ...geometry,
        coordinates: adjustCoordinatesForCrossing(coordinates)
      };

    case 'Polygon':
      return {
        ...geometry,
        coordinates: coordinates.map(ring => adjustCoordinatesForCrossing(ring))
      };

    case 'MultiLineString':
      return {
        ...geometry,
        coordinates: coordinates.map(lineString => adjustCoordinatesForCrossing(lineString))
      };

    case 'MultiPolygon':
      return {
        ...geometry,
        coordinates: coordinates.map(polygon =>
          polygon.map(ring => adjustCoordinatesForCrossing(ring))
        )
      };

    default:
      return geometry;
    }
  };

  featCollection.features = featCollection.features.map((feature) => {
    if (!feature?.geometry) return feature;

    return {
      ...feature,
      geometry: processGeometry(feature.geometry)
    };
  });

  return featCollection;
};

export const convertTrackFeatureCollectionToPoints = feature => {
  if (!feature.features.length) return featureCollection([]);

  const [{ properties: { coordinateProperties } }] = feature.features;
  const pointFeatureCollection = explode(feature);

  const addTimeAndBearingToPointFeature = (item, index, collection) => {
    const returnValue = { ...item };
    const { coordinateProperties: _omittedCoordProps, ...restProperties } = returnValue.properties;

    const measuredBearing = collection[index - 1] ? bearing(item.geometry, collection[index - 1].geometry) : 0;


    return {
      ...returnValue,
      properties: {
        ...restProperties,
        time: coordinateProperties.times[index],
        bearing: measuredBearing,
        index,
      },
    };
  };


  pointFeatureCollection.features = pointFeatureCollection.features
    .map(addTimeAndBearingToPointFeature);

  return pointFeatureCollection;
};

const dateIsAtOrAfterDate = (date, targetDate) =>
  new Date(date) - new Date(targetDate) >= 0;

const dateIsAtOrBeforeDate = (date, targetDate) =>
  dateIsAtOrAfterDate(targetDate, date);

const findDateIndexInRange = (times, targetDate, startIndex = 0, endIndex = times.length - 1) => { // binary searching in an array of dates for the first date which is at or after a target date.
  while (startIndex < endIndex) {
    const timeIndex = Math.floor(startIndex + ((endIndex - startIndex) + 1) / 2);

    if (dateIsAtOrAfterDate(times[timeIndex], targetDate)) {
      return findDateIndexInRange(times, targetDate, timeIndex, endIndex);
    }
    else {
      return findDateIndexInRange(times, targetDate, startIndex, timeIndex - 1);
    }
  }
  return (dateIsAtOrAfterDate(times[startIndex], targetDate)) ? startIndex : -1;
};

export const findTimeEnvelopeIndices = (times, from = null, until = null) => {
  const results = {};
  if (!from && !until) return {
    from, until,
  };

  const earliestTime = times[times.length - 1];
  const mostRecentTime = times[0];

  if (from) {
    results.from = dateIsAtOrAfterDate(earliestTime, from)
      ? times.length - 1
      : findDateIndexInRange(times, from);
  }
  if (until) {
    // Times run newest first, so `until` starts the kept slice. With nothing
    // newer than the window that is index 0; stepping past it would drop it.
    if (dateIsAtOrBeforeDate(mostRecentTime, until)) {
      results.until = 0;
    } else {
      const untilIndex = findDateIndexInRange(times, until);

      if (
        times[untilIndex] === earliestTime
        && dateIsAtOrAfterDate(earliestTime, until)
      ) {
        results.until = times.length;
      } else if (untilIndex > -1) {
        results.until = isEqualDate(new Date(times[untilIndex]), new Date(until)) ? untilIndex : untilIndex + 1;
      }
    }
  }
  return results;
};

export const trimArrayWithEnvelopeIndices = (collection, envelope = {}) => {
  let results = [...collection];
  const { from, until } = envelope;

  if (!window.isNaN(from)) {
    results = results.slice(0, from + 1);
  }
  if (!window.isNaN(until)) {
    results = results.slice(until, collection.length + 1);
  }
  return results;
};

export const trackHasDataWithinTimeRange = (trackData, since = null, until = null) => {
  if (!since && !until) return true;

  const { fetchedDateRange, track } = trackData;

  // A subject with no positions in the window it was fetched for comes back
  // with no line at all, and that window is all there is to answer with.
  const times = track.features[0]?.properties?.coordinateProperties?.times ?? EMPTY_TIMES;

  const [first] = times;
  const last = times[times.length - 1];


  if (
    since
    && new Date(since).getTime() < new Date(
      first ?
        Math.min(
          new Date(fetchedDateRange.since).getTime(),
          new Date(first).getTime(),
        ) : new Date(fetchedDateRange.since).getTime()
    ).getTime()
  ) {
    return false;
  }

  if (
    until
    && new Date(until).getTime() > new Date(
      last ? Math.max(
        new Date(fetchedDateRange.until).getTime(),
        new Date(last).getTime(),
      ) : new Date(fetchedDateRange.until).getTime()
    ).getTime()) {
    return false;
  }
  return true;
};

// The window fetchTracksIfNecessary fetches tracks for, in the given state.
export const calcTrackFetchDateRange = (state, optionalDateBoundaries) => {
  const { data: { eventFilter }, view: { timeSliderState } } = state;
  const { active: timeSliderActive } = timeSliderState;

  let dateRange;

  const { length, origin: trackLengthOrigin } = selectTrackSettings(state);
  const { lower: eventFilterSince, upper: eventFilterUntil } = eventFilter.filter.date_range;

  if (trackLengthOrigin === TRACK_LENGTH_ORIGINS.EVENT_FILTER) {
    dateRange = removeNullAndUndefinedValuesFromObject({ since: eventFilterSince, until: eventFilterUntil });
  } else if (trackLengthOrigin === TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH) {
    dateRange = removeNullAndUndefinedValuesFromObject({
      since: timeSliderActive ? eventFilterSince : startOfDay(subDays(new Date(), length)),
      // The map never draws past the filter's end, so fetching beyond it is
      // wasted. The virtual date moves with the handle, so it would refetch.
      until: timeSliderActive ? eventFilterUntil : undefined,
    });
  }

  // Optional boundaries only widen the request, so it covers them too.
  if (optionalDateBoundaries) {
    if (!!optionalDateBoundaries.since && !!dateRange.since) {
      dateRange.since = new Date(
        Math.min(new Date(optionalDateBoundaries.since).getTime(), new Date(dateRange.since).getTime())
      ).toISOString();
    }

    if (!!optionalDateBoundaries.until && !!dateRange.until) {
      dateRange.until = new Date(
        Math.max(new Date(optionalDateBoundaries.until).getTime(), new Date(dateRange.until).getTime())
      ).toISOString();
    }
  }

  return dateRange;
};

// Whether fetchTracksIfNecessary would fetch the track, rather than keep the
// stored one, which already covers the window.
export const isTrackFetchNeeded = (state, id, dateRange = calcTrackFetchDateRange(state)) => {
  const trackData = state.data.tracks[id];

  return !trackData || !trackHasDataWithinTimeRange(trackData, dateRange.since, dateRange.until);
};

const TRACK_REQUEST_LISTENERS = new Set();

const trackFetchState = {};

const notifyTrackRequestListeners = () => TRACK_REQUEST_LISTENERS.forEach((listener) => listener());

export const isTrackRequestPending = (subjectId) => !!trackFetchState[subjectId];

export const subscribeToTrackRequests = (listener) => {
  TRACK_REQUEST_LISTENERS.add(listener);

  return () => TRACK_REQUEST_LISTENERS.delete(listener);
};

export const fetchTracksIfNecessary = (ids, config) => {
  const optionalDateBoundaries = config?.optionalDateBoundaries;
  const state = store.getState();
  const { data: { tracks } } = state;

  const results = ids.map((id) => {
    const dateRange = calcTrackFetchDateRange(state, optionalDateBoundaries);

    const trackData = tracks[id];

    const buildRequest = () => {
      const cancelToken = CancelToken.source();

      const request = store.dispatch(fetchTracks(dateRange, cancelToken, id))
        .finally(() => {
          if (trackFetchState[id]?.cancelToken === cancelToken) {
            delete trackFetchState[id];
            notifyTrackRequestListeners();
          }
        });

      trackFetchState[id] = {
        cancelToken,
        dateRange,
        request,
      };
      notifyTrackRequestListeners();

      return request;
    };

    const handleFetch = () => {
      if (!trackFetchState[id]) {
        return buildRequest();
      }

      let shouldCancelPriorRequest = false;

      const ongoingRequest = trackFetchState[id];
      const oldRange = ongoingRequest?.dateRange;

      if (!!oldRange?.since && !!dateRange.since) {
        if (new Date(dateRange.since).getTime() < new Date(oldRange.since).getTime()) {
          shouldCancelPriorRequest = true;
        }
      } else if (oldRange?.until) {
        if (!dateRange.until
          || new Date(dateRange.until).getTime() > new Date(oldRange.until).getTime()) {
          shouldCancelPriorRequest = true;
        }
      }

      if (shouldCancelPriorRequest) {
        trackFetchState[id].cancelToken.cancel();
        return buildRequest();
      }

      return ongoingRequest.request;
    };

    if (isTrackFetchNeeded(state, id, dateRange)) {
      return handleFetch();
    }
    return trackData;
  });

  return Promise.all(results);
};

export const trimTrackDataToTimeRange = (trackData, from = null, until = null) => {

  const { track, points, ...rest } = trackData;

  const [originalTrack] = track.features;
  if ((!from && !until) || !originalTrack?.geometry) return { track, points };

  const indices = findTimeEnvelopeIndices(originalTrack.properties.coordinateProperties.times, from ? new Date(from) : null, until ? new Date(until) : until);

  if (window.isNaN(indices.from) && window.isNaN(indices.until)) {
    return { track, points };
  }

  if (
    indices.from === (originalTrack.properties.coordinateProperties.times.length - 1)
    && indices.until === 0
  ) {
    return { track, points };
  }

  const trackResults = cloneDeep(originalTrack);

  trackResults.geometry.coordinates = trimArrayWithEnvelopeIndices(trackResults.geometry.coordinates, indices);

  trackResults.properties.coordinateProperties.times = trimArrayWithEnvelopeIndices(trackResults.properties.coordinateProperties.times, indices);

  if (!trackResults.geometry.coordinates.length && originalTrack.geometry.coordinates.length) {
    const lastIndex = originalTrack.geometry.coordinates.length - 1;
    trackResults.geometry.coordinates = [originalTrack.geometry.coordinates[lastIndex]];
    trackResults.properties.coordinateProperties.times = [trackResults.properties.coordinateProperties.times[lastIndex]];
  }

  return {
    track: {
      ...track,
      features: [trackResults],
    },
    points: {
      ...points,
      features: trimArrayWithEnvelopeIndices(points.features, indices),
    },
    indices,
    ...rest,
  };

};

// The length in kilometers of the stretch of a track within a time range.
export const trackLengthWithinTimeRange = (trackData, from = null, until = null) => {
  const [trackFeature] = trackData.track.features;

  if (!trackFeature?.geometry) {
    return 0;
  }

  const { coordinates } = trackFeature.geometry;

  const measure = (positions) => positions.length > 1 ? length(lineString(positions)) : 0;

  if (!from && !until) {
    return measure(coordinates);
  }

  const indices = findTimeEnvelopeIndices(
    trackFeature.properties.coordinateProperties.times,
    from ? new Date(from) : null,
    until ? new Date(until) : null
  );

  return measure(trimArrayWithEnvelopeIndices(coordinates, indices));
};

export const addSocketStatusUpdateToTrack = (tracks, newData) => {
  const { track, points, ...rest } = tracks;

  const update = { ...newData };

  delete update.mid;
  delete update.trace_id;

  update.properties = merge({}, points.features[0].properties, update.properties);

  // The merge seeds this point from the previously newest one, whose `time` belongs to that
  // point; the incoming position carries its own under coordinateProperties.
  if (update.properties.coordinateProperties?.time) {
    update.properties.time = update.properties.coordinateProperties.time;
  }

  const [trackFeature] = track.features;

  if (update.geometry
    && !isEqual(update.geometry.coordinates, trackFeature.geometry.coordinates[0])) {
    const updatedTrack = {
      ...track,
    };
    updatedTrack.features[0].geometry.coordinates.unshift(update.geometry.coordinates);
    updatedTrack.features[0].properties.coordinateProperties.times.unshift(update.properties.coordinateProperties.time);

    const updatedPoints = {
      ...points,
    };

    updatedPoints.features.unshift(update);
    updatedPoints.features[1].properties.bearing = bearing(updatedPoints.features[1].geometry.coordinates, updatedPoints.features[0].geometry.coordinates);

    const withPointIndex = {
      ...updatedPoints,
      features: updatedPoints.features.map((point, index) => ({
        ...point,
        properties: {
          ...point.properties,
          index,
        },
      }))
    };

    return {
      track: updatedTrack, points: withPointIndex, ...rest,
    };
  }
  return tracks;
};

export const getTimeOfDayPeriodBasedOnTime = (datetimeString, timeZone) => {
  const [hour, min] = getTimeInTimezone(new Date(datetimeString), timeZone).split(':');
  const parsedHour = (parseInt(hour) * 60);

  const trackTotalMinutesInTZ = parsedHour === MAX_MINUTES_PER_DAY
    ? MAX_MINUTES_PER_DAY
    : (parsedHour + parseInt(min)) || MAX_MINUTES_PER_DAY;

  return TIME_OF_DAY_PERIODS.find((timeOfDayPeriod) =>
    trackTotalMinutesInTZ >= timeOfDayPeriod.rangeMinutesMin && trackTotalMinutesInTZ <= timeOfDayPeriod.rangeMinutesMax
  );
};

/*
* This method split all track points by segments formed by a line-string object of 2 points having:
*   - Coors and times of points A and B
*   - assigning a startColor and endColor based on the time of each point
* The segmentation will allow us to set a line gradient with specific stop colors to each line.
* This being a workaround of the issue of MapBox not being able to apply dynamically data-drive stop colors for a gradient line.
* */
const buildTrackFeatureSegments = (lineStringFeature, timeZone) => {
  if (!lineStringFeature?.geometry ||
    lineStringFeature.geometry?.type !== 'LineString' ||
    !lineStringFeature.properties?.coordinateProperties?.times) {
    return [];
  }

  const {
    geometry: {
      coordinates
    },
    properties: {
      coordinateProperties: {
        times
      }
    }
  } = lineStringFeature;

  // At least there should be 2 points to create the line string and the amount of times should be the same as the amount of coordinates
  if (coordinates.length < 2 || coordinates.length !== times.length) {
    return [];
  }

  const segments = [];

  // Create a line segment for each pair of consecutive points
  for (let i = 0; i < coordinates.length - 1; i++) {
    const startTime = times[i];
    const endTime = times[i + 1];
    const startCoors = coordinates[i];
    const endCoors = coordinates[i + 1];

    if (!endTime || !endCoors) {
      break;
    }

    const startColor = COLOR_TOKENS[getTimeOfDayPeriodBasedOnTime(startTime, timeZone).colorToken];
    const endColor = COLOR_TOKENS[getTimeOfDayPeriodBasedOnTime(endTime, timeZone).colorToken];

    segments.push({
      type: 'Feature',
      properties: {
        startColor,
        endColor,
        startTime,
        endTime
      },
      geometry: {
        type: 'LineString',
        coordinates: [startCoors, endCoors]
      }
    });
  }

  return segments;
};

// A patrol track carries one line feature per stretch its subject was on the
// patrol, so every feature is segmented, not just the first.
export const buildTrackSegments = (trackFeatureCollection, timeZone) => featureCollection(
  (trackFeatureCollection?.features ?? [])
    .flatMap((lineStringFeature) => buildTrackFeatureSegments(lineStringFeature, timeZone))
);
