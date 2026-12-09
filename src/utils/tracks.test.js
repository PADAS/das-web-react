import axios from 'axios';
import { startOfDay, subDays } from 'date-fns';

import { COLOR_TOKENS } from './colors';
import { setDisplayTimeZone } from './datetime';
import store from '../store';
import { TIME_OF_DAY_PERIODS } from '../constants';
import { TRACK_LENGTH_ORIGINS, TRACKS_API_URL } from '../ducks/tracks';

import {
  addSocketStatusUpdateToTrack,
  buildTrackSegments,
  calcTrackFetchDateRange,
  fetchTracksIfNecessary,
  fixAntimeridianCrossing,
  findTimeEnvelopeIndices,
  getTimeOfDayPeriodBasedOnTime,
  trackHasDataWithinTimeRange,
  trackLengthWithinTimeRange,
} from './tracks';

jest.mock('../store', () => ({
  __esModule: true,
  default: { dispatch: jest.fn(), getState: jest.fn() },
}));

describe('utils - tracks', () => {
  describe('getTimeOfDayPeriodBasedOnTime', () => {
    const baseDateTimeString = '2025-02-21T21:41:14.677Z';

    test('returns the period the time falls into in the given time zone', () => {
      expect(
        getTimeOfDayPeriodBasedOnTime(
          baseDateTimeString,
          'America/Monterrey'
        )
      ).toBe(TIME_OF_DAY_PERIODS[1]);
    });

    test('returns the period the time falls into in another given time zone', () => {
      expect(
        getTimeOfDayPeriodBasedOnTime(
          baseDateTimeString,
          'Asia/Hong_Kong'
        )
      ).toBe(TIME_OF_DAY_PERIODS[5]);
    });

    test('returns the 06:01 - 09:00 period for a time between six and nine in the morning', () => {
      expect(getTimeOfDayPeriodBasedOnTime('2025-02-21T07:30:00.000Z', 'UTC').rangeString).toBe('06:01 - 09:00');
    });

    test('returns the period the time falls into in the runtime time zone when no time zone is set', () => {
      expect(getTimeOfDayPeriodBasedOnTime(baseDateTimeString, null)).toBe(
        getTimeOfDayPeriodBasedOnTime(baseDateTimeString, Intl.DateTimeFormat().resolvedOptions().timeZone)
      );
    });
  });

  describe('buildFeatureCollectionOfTwoPointLineStringSegments', () => {

    const track = {
      'type': 'FeatureCollection',
      'features': [
        {
          'type': 'Feature',
          'geometry': {
            'type': 'LineString',
            'coordinates': [
              [
                -109.41014560634443,
                -27.166035291320892
              ],
              [
                -109.41937192180515,
                -27.161194427154097
              ],
              [
                -109.42032127709739,
                -27.17047350291985
              ],
              [
                -109.37653132599918,
                -27.08924213333757
              ],
              [
                -109.38397002503892,
                -27.114204665851712
              ]
            ]
          },
          'properties': {
            'coordinateProperties': {
              'times': [
                '2025-02-27T21:42:01+00:00',
                '2025-02-24T06:06:05+00:00',
                '2025-02-24T03:58:02+00:00',
                '2025-02-17T00:16:01+00:00',
                '2025-02-14T12:24:01+00:00'
              ]
            }
          }
        }
      ]
    };

    test('builds feature collection of two-point line string segments', () => {

      const resultFeatures = [
        {
          properties: {
            startColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[1].colorToken],
            endColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[4].colorToken],
            startTime: '2025-02-27T21:42:01+00:00',
            endTime: '2025-02-24T06:06:05+00:00'
          },
          geometry: {
            coordinates: [
              [-109.41014560634443, -27.166035291320892],
              [-109.41937192180515, -27.161194427154097]
            ]
          }
        },
        {
          properties: {
            startColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[4].colorToken],
            endColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[3].colorToken],
            startTime: '2025-02-24T06:06:05+00:00',
            endTime: '2025-02-24T03:58:02+00:00'
          },
          geometry: {
            coordinates: [
              [-109.41937192180515, -27.161194427154097],
              [-109.42032127709739, -27.17047350291985]
            ]
          }
        },
        {
          properties: {
            startColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[3].colorToken],
            endColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[2].colorToken],
            startTime: '2025-02-24T03:58:02+00:00',
            endTime: '2025-02-17T00:16:01+00:00'
          },
          geometry: {
            coordinates: [
              [-109.42032127709739, -27.17047350291985],
              [-109.37653132599918, -27.08924213333757]
            ]
          }
        },
        {
          properties: {
            startColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[2].colorToken],
            endColor: COLOR_TOKENS[TIME_OF_DAY_PERIODS[6].colorToken],
            startTime: '2025-02-17T00:16:01+00:00',
            endTime: '2025-02-14T12:24:01+00:00'
          },
          geometry: {
            coordinates: [
              [-109.37653132599918, -27.08924213333757],
              [-109.38397002503892, -27.114204665851712]
            ]
          }
        }
      ];

      const trackSegments = buildTrackSegments(track, 'America/Monterrey');

      expect(trackSegments.features.length).toBe(resultFeatures.length);
      expect(trackSegments.type).toBe('FeatureCollection');

      trackSegments.features.forEach((feature, index) => {
        const expectedFeature = resultFeatures[index];

        expect(feature.type).toBe('Feature');

        // expected properties
        expect(feature.properties.startColor).toBe(expectedFeature.properties.startColor);
        expect(feature.properties.endColor).toBe(expectedFeature.properties.endColor);
        expect(feature.properties.endColor).toBe(expectedFeature.properties.endColor);
        expect(feature.properties.startTime).toBe(expectedFeature.properties.startTime);
        expect(feature.properties.endTime).toBe(expectedFeature.properties.endTime);

        // expected geometry
        expect(feature.geometry.type).toBe('LineString');
        expect(feature.geometry.coordinates).toStrictEqual(expectedFeature.geometry.coordinates);
      });

    });

    test('segments every feature of a track, not only the first', () => {
      const secondFeature = {
        geometry: {
          coordinates: [[-109.3, -27.1], [-109.31, -27.11], [-109.32, -27.12]],
          type: 'LineString',
        },
        properties: {
          coordinateProperties: {
            times: ['2023-07-05T12:00:00-06:00', '2023-07-05T11:00:00-06:00', '2023-07-05T10:00:00-06:00'],
          },
        },
        type: 'Feature',
      };

      const trackSegments = buildTrackSegments(
        { ...track, features: [...track.features, secondFeature] },
        'America/Monterrey'
      );

      expect(trackSegments.features.length)
        .toBe(buildTrackSegments(track, 'America/Monterrey').features.length + 2);
    });

    test('returns empty feature collection when track data has no features', () => {
      const emptyTracks = { ...track };
      emptyTracks.features = [];

      const emptyFeatureCollection = buildTrackSegments(emptyTracks, 'America/Monterrey');

      expect(emptyFeatureCollection.features.length).toBe(0);
      expect(emptyFeatureCollection.type).toBe('FeatureCollection');
    });

    test('returns empty feature collection when track data has no valid features', () => {
      const invalidFeaturesTrack = { ...track };
      invalidFeaturesTrack.features = [{}];

      const emptyFeatureCollection = buildTrackSegments(invalidFeaturesTrack, 'America/Monterrey');

      expect(emptyFeatureCollection.features.length).toBe(0);
      expect(emptyFeatureCollection.type).toBe('FeatureCollection');
    });

    test('returns empty feature collection when track feature has no enough data', () => {
      const feature = { ...track.features[0] };
      feature.geometry.coordinates = [];

      const notEnoughFeaturesTracks = { ...track };
      notEnoughFeaturesTracks.features = [feature];

      const emptyFeatureCollection = buildTrackSegments(notEnoughFeaturesTracks, 'America/Monterrey');

      expect(emptyFeatureCollection.features.length).toBe(0);
      expect(emptyFeatureCollection.type).toBe('FeatureCollection');
    });


  });

  describe('trackHasDataWithinTimeRange', () => {
    const trackDataFetchedSince = (since) => ({
      fetchedDateRange: { since, until: null },
      track: {
        features: [{
          geometry: { coordinates: [[1, 0], [0, 0]], type: 'LineString' },
          properties: { coordinateProperties: { times: ['2026-04-13T02:00:00.000Z', since] } },
          type: 'Feature',
        }],
        type: 'FeatureCollection',
      },
    });

    test('answers for a range the fetched window covers', () => {
      expect(trackHasDataWithinTimeRange(trackDataFetchedSince('2026-04-13T01:00:00.000Z'), '2026-04-13T01:30:00.000Z'))
        .toBe(true);
    });

    test('does not answer for a range that reaches back past the fetched window', () => {
      expect(trackHasDataWithinTimeRange(trackDataFetchedSince('2026-04-13T01:00:00.000Z'), '2026-04-13T00:00:00.000Z'))
        .toBe(false);
    });

    const emptyTrackDataFetchedSince = (since) => ({
      fetchedDateRange: { since, until: null },
      track: { features: [], type: 'FeatureCollection' },
    });

    test('answers for a range the window a track came back empty from covers', () => {
      expect(trackHasDataWithinTimeRange(
        emptyTrackDataFetchedSince('2026-04-13T01:00:00.000Z'),
        '2026-04-13T01:30:00.000Z'
      )).toBe(true);
    });

    test('does not answer for a range reaching back past the window a track came back empty from', () => {
      expect(trackHasDataWithinTimeRange(
        emptyTrackDataFetchedSince('2026-04-13T01:00:00.000Z'),
        '2026-04-13T00:00:00.000Z'
      )).toBe(false);
    });
  });

  describe('trackLengthWithinTimeRange', () => {
    // A degree of longitude at the equator.
    const ONE_DEGREE_IN_KILOMETERS = 111.19;

    // Tracks are stored most recent position first.
    const trackData = {
      track: {
        features: [{
          geometry: { coordinates: [[3, 0], [2, 0], [1, 0], [0, 0]], type: 'LineString' },
          properties: {
            coordinateProperties: {
              times: [
                '2026-04-13T04:00:00.000Z',
                '2026-04-13T03:00:00.000Z',
                '2026-04-13T02:00:00.000Z',
                '2026-04-13T01:00:00.000Z',
              ],
            },
          },
          type: 'Feature',
        }],
        type: 'FeatureCollection',
      },
    };

    test('measures only the positions within the time range', () => {
      expect(trackLengthWithinTimeRange(trackData, '2026-04-13T02:00:00.000Z', '2026-04-13T03:00:00.000Z'))
        .toBeCloseTo(ONE_DEGREE_IN_KILOMETERS, 1);
    });

    test('measures up to the most recent position when there is no end of the range', () => {
      expect(trackLengthWithinTimeRange(trackData, '2026-04-13T02:00:00.000Z'))
        .toBeCloseTo(2 * ONE_DEGREE_IN_KILOMETERS, 1);
    });

    test('measures the whole track when there is no time range', () => {
      expect(trackLengthWithinTimeRange(trackData)).toBeCloseTo(3 * ONE_DEGREE_IN_KILOMETERS, 1);
    });

    test('leaves the track untouched', () => {
      const originalTrackData = JSON.parse(JSON.stringify(trackData));

      trackLengthWithinTimeRange(trackData, '2026-04-13T02:00:00.000Z', '2026-04-13T03:00:00.000Z');

      expect(trackData).toEqual(originalTrackData);
    });

    test('measures no length for a time range holding a single position', () => {
      expect(trackLengthWithinTimeRange(trackData, '2026-04-13T02:00:00.000Z', '2026-04-13T02:00:00.000Z')).toBe(0);
    });

    test('measures no length for a track without geometry', () => {
      const trackWithoutGeometry = { track: { features: [{ properties: {}, type: 'Feature' }] } };

      expect(trackLengthWithinTimeRange(trackWithoutGeometry)).toBe(0);
      expect(trackLengthWithinTimeRange(trackWithoutGeometry, '2026-04-13T02:00:00.000Z')).toBe(0);
    });
  });

  describe('fixAntimeridianCrossing', () => {

    test('returns original collection when input is null or undefined', () => {
      expect(fixAntimeridianCrossing(null)).toBe(null);
      expect(fixAntimeridianCrossing(undefined)).toBe(undefined);
    });

    test('returns original collection when features array is empty', () => {
      const emptyCollection = { type: 'FeatureCollection', features: [] };
      expect(fixAntimeridianCrossing(emptyCollection)).toBe(emptyCollection);
    });

    test('handles LineString geometry with antimeridian crossing', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [170, 10],
                [-170, 15], // This should be adjusted to 190
                [175, 20]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates).toEqual([
        [170, 10],
        [190, 15], // 360 - 170 = 190
        [175, 20]
      ]);
    });

    test('handles LineString geometry with negative antimeridian crossing', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [-170, 10],
                [170, 15], // This should be adjusted to -190
                [-175, 20]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates).toEqual([
        [-170, 10],
        [-190, 15], // 170 - 360 = -190
        [-175, 20]
      ]);
    });

    test('handles Polygon geometry with antimeridian crossing', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [170, 10],
                  [-170, 15], // This should be adjusted to 190
                  [175, 20],
                  [170, 10] // Close the ring
                ]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates[0]).toEqual([
        [170, 10],
        [190, 15],
        [175, 20],
        [170, 10]
      ]);
    });

    test('handles MultiLineString geometry with antimeridian crossing', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'MultiLineString',
              coordinates: [
                [
                  [170, 10],
                  [-170, 15], // This should be adjusted to 190
                  [175, 20]
                ],
                [
                  [-170, 30],
                  [170, 35], // This should be adjusted to -190
                  [-175, 40]
                ]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates[0]).toEqual([
        [170, 10],
        [190, 15],
        [175, 20]
      ]);
      expect(result.features[0].geometry.coordinates[1]).toEqual([
        [-170, 30],
        [-190, 35],
        [-175, 40]
      ]);
    });

    test('handles MultiPolygon geometry with antimeridian crossing', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'MultiPolygon',
              coordinates: [
                [
                  [
                    [170, 10],
                    [-170, 15], // This should be adjusted to 190
                    [175, 20],
                    [170, 10]
                  ]
                ]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates[0][0]).toEqual([
        [170, 10],
        [190, 15],
        [175, 20],
        [170, 10]
      ]);
    });

    test('leaves Point geometry unchanged', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [170, 10]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates).toEqual([170, 10]);
    });

    test('leaves MultiPoint geometry unchanged', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'MultiPoint',
              coordinates: [[170, 10], [-170, 15]]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates).toEqual([[170, 10], [-170, 15]]);
    });

    test('handles multiple features with different geometry types', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [170, 10],
                [-170, 15] // This should be adjusted to 190
              ]
            },
            properties: {}
          },
          {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [170, 10]
            },
            properties: {}
          },
          {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [-170, 30],
                  [170, 35], // This should be adjusted to -190
                  [-175, 40],
                  [-170, 30]
                ]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      // LineString should be fixed
      expect(result.features[0].geometry.coordinates).toEqual([
        [170, 10],
        [190, 15]
      ]);

      // Point should be unchanged
      expect(result.features[1].geometry.coordinates).toEqual([170, 10]);

      // Polygon should be fixed
      expect(result.features[2].geometry.coordinates[0]).toEqual([
        [-170, 30],
        [-190, 35],
        [-175, 40],
        [-170, 30]
      ]);
    });

    test('handles features with no geometry', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: null,
            properties: {}
          },
          {
            type: 'Feature',
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry).toBe(null);
      expect(result.features[1].geometry).toBeUndefined();
    });

    test('handles unknown geometry types by returning them unchanged', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'UnknownGeometry',
              coordinates: [[170, 10], [-170, 15]]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates).toEqual([[170, 10], [-170, 15]]);
    });

    test('handles coordinates that do not cross antimeridian', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [10, 10],
                [20, 15],
                [30, 20]
              ]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      expect(result.features[0].geometry.coordinates).toEqual([
        [10, 10],
        [20, 15],
        [30, 20]
      ]);
    });

    test('handles large rectangle crossing antimeridian correctly', () => {
      const trackFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [[
                [170, 60],   // Top-left (western edge)
                [-170, 60],  // Top-right (eastern edge) - crosses antimeridian
                [-170, -60], // Bottom-right
                [170, -60],  // Bottom-left
                [170, 60]    // Close the ring
              ]]
            },
            properties: {}
          }
        ]
      };

      const result = fixAntimeridianCrossing(trackFeatureCollection);

      // For a large rectangle crossing the antimeridian, we expect:
      // - First coordinate stays the same: [170, 60]
      // - Second coordinate should be adjusted to [190, 60] (not -170)
      // - Third coordinate should be adjusted to [190, -60] (not -170)
      // - Fourth coordinate should be adjusted to [170, -60] (stays the same)
      // - Fifth coordinate should be adjusted to [170, 60] (stays the same)
      expect(result.features[0].geometry.coordinates[0]).toEqual([
        [170, 60],
        [190, 60],   // -170 + 360 = 190
        [190, -60],  // -170 + 360 = 190
        [170, -60],
        [170, 60]
      ]);
    });

  });

  describe('addSocketStatusUpdateToTrack', () => {
    const EARLIER_TIME = '2021-01-27T09:04:25+00:00';
    const LATEST_TIME = '2021-01-27T09:09:30+00:00';

    const trackWithOnePoint = () => ({
      points: {
        features: [{
          geometry: { coordinates: [1, 1], type: 'Point' },
          properties: { coordinateProperties: { time: EARLIER_TIME }, id: 'subject-id', time: EARLIER_TIME },
        }],
      },
      track: {
        features: [{
          geometry: { coordinates: [[1, 1]], type: 'LineString' },
          properties: { coordinateProperties: { times: [EARLIER_TIME] } },
        }],
      },
    });

    const statusUpdate = {
      geometry: { coordinates: [2, 2], type: 'Point' },
      properties: { coordinateProperties: { time: LATEST_TIME } },
    };

    test('times the appended point by the incoming position, not the point it was merged from', () => {
      const updated = addSocketStatusUpdateToTrack(trackWithOnePoint(), statusUpdate);

      expect(updated.points.features[0].properties.time).toBe(LATEST_TIME);
    });

    test('leaves the point it was merged from at its own time', () => {
      const updated = addSocketStatusUpdateToTrack(trackWithOnePoint(), statusUpdate);

      expect(updated.points.features[1].properties.time).toBe(EARLIER_TIME);
    });

    test('carries over properties the update does not supply', () => {
      const updated = addSocketStatusUpdateToTrack(trackWithOnePoint(), statusUpdate);

      expect(updated.points.features[0].properties.id).toBe('subject-id');
    });
  });

  describe('calcTrackFetchDateRange', () => {
    test('reaches back the length set for the session, not the user\'s own', () => {
      jest.useFakeTimers({ now: new Date('2026-12-04T12:00:00.000Z') });
      const state = {
        data: { eventFilter: { filter: { date_range: { lower: '2026-11-01T00:00:00.000Z', upper: null } } } },
        view: {
          timeSliderState: { active: false },
          trackSettings: {
            length: 21,
            origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
            sessionLengthAndOrigin: { length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
          },
        },
      };

      const dateRange = calcTrackFetchDateRange(state);
      jest.useRealTimers();

      expect(dateRange).toEqual({ since: startOfDay(subDays(new Date('2026-12-04T12:00:00.000Z'), 3)) });
    });
  });

  describe('fetchTracksIfNecessary', () => {
    const EVENT_FILTER_LOWER = '2026-08-01T00:00:00.000Z';
    const EVENT_FILTER_UPPER = '2026-08-20T00:00:00.000Z';
    // A virtual date is in play throughout, so a request narrowed to it would be visible.
    const VIRTUAL_DATE = '2026-08-15T00:00:00.000Z';

    // Resolves once every pending microtask and timer callback has run.
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

    let pendingRequestResolvers;

    // Dispatched requests stay pending until released.
    const releaseOneRequest = async () => {
      pendingRequestResolvers.shift()?.();

      await settle();
    };

    const releaseAllRequests = async () => {
      while (pendingRequestResolvers.length) {
        await releaseOneRequest();
      }
    };

    beforeEach(() => {
      pendingRequestResolvers = [];

      store.dispatch.mockImplementation(
        () => new Promise((resolve) => pendingRequestResolvers.push(resolve))
      );
      store.getState.mockReturnValue({
        data: {
          eventFilter: { filter: { date_range: { lower: EVENT_FILTER_LOWER, upper: null } } },
          tracks: {},
        },
        view: {
          timeSliderState: { active: true, virtualDate: VIRTUAL_DATE },
          trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      });
    });

    afterEach(async () => {
      // Settles outstanding requests so no pending work leaks into the next test.
      await releaseAllRequests();

      jest.restoreAllMocks();
      jest.clearAllMocks();
      jest.useRealTimers();
      setDisplayTimeZone(null);
    });

    test('leaves the upper bound open while the time slider is active', async () => {
      jest.spyOn(axios, 'get').mockResolvedValue({ data: { data: { features: [] } } });
      // Runs the real fetchTracks thunk so the request window itself can be asserted.
      store.dispatch.mockImplementation((thunk) => thunk(jest.fn()));

      await fetchTracksIfNecessary(['subject-1']);

      expect(axios.get).toHaveBeenCalledWith(
        TRACKS_API_URL('subject-1'),
        expect.objectContaining({ params: { since: EVENT_FILTER_LOWER } }),
      );
    });

    test('bounds the request by the event filter end date while the time slider is active', async () => {
      jest.spyOn(axios, 'get').mockResolvedValue({ data: { data: { features: [] } } });
      // Runs the real fetchTracks thunk so the request window itself can be asserted.
      store.dispatch.mockImplementation((thunk) => thunk(jest.fn()));
      store.getState.mockReturnValue({
        data: {
          eventFilter: { filter: { date_range: { lower: EVENT_FILTER_LOWER, upper: EVENT_FILTER_UPPER } } },
          tracks: {},
        },
        view: {
          timeSliderState: { active: true, virtualDate: VIRTUAL_DATE },
          trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      });

      await fetchTracksIfNecessary(['subject-1']);

      expect(axios.get).toHaveBeenCalledWith(
        TRACKS_API_URL('subject-1'),
        expect.objectContaining({ params: { since: EVENT_FILTER_LOWER, until: EVENT_FILTER_UPPER } }),
      );
    });

    test('leaves the upper bound open on an event filter end date while the time slider is closed', async () => {
      jest.spyOn(axios, 'get').mockResolvedValue({ data: { data: { features: [] } } });
      // Runs the real fetchTracks thunk so the request window itself can be asserted.
      store.dispatch.mockImplementation((thunk) => thunk(jest.fn()));
      store.getState.mockReturnValue({
        data: {
          eventFilter: { filter: { date_range: { lower: EVENT_FILTER_LOWER, upper: EVENT_FILTER_UPPER } } },
          tracks: {},
        },
        view: {
          timeSliderState: { active: false },
          trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      });

      await fetchTracksIfNecessary(['subject-1']);

      expect(axios.get).toHaveBeenCalledWith(
        TRACKS_API_URL('subject-1'),
        expect.objectContaining({ params: { since: startOfDay(subDays(new Date(), 21)) } }),
      );
    });

    test('asks for the configured track length while the time slider is closed', async () => {
      jest.spyOn(axios, 'get').mockResolvedValue({ data: { data: { features: [] } } });
      // Runs the real fetchTracks thunk so the request window itself can be asserted.
      store.dispatch.mockImplementation((thunk) => thunk(jest.fn()));
      store.getState.mockReturnValue({
        data: {
          eventFilter: { filter: { date_range: { lower: EVENT_FILTER_LOWER, upper: null } } },
          tracks: {},
        },
        view: {
          timeSliderState: { active: false },
          trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      });

      await fetchTracksIfNecessary(['subject-1']);

      expect(axios.get).toHaveBeenCalledWith(
        TRACKS_API_URL('subject-1'),
        expect.objectContaining({ params: { since: startOfDay(subDays(new Date(), 21)) } }),
      );
    });

    test('asks for the configured track length from midnight in the display time zone', async () => {
      jest.useFakeTimers({ now: new Date('2026-09-29T03:00:00.000Z'), toFake: ['Date'] });
      setDisplayTimeZone('America/Los_Angeles');
      jest.spyOn(axios, 'get').mockResolvedValue({ data: { data: { features: [] } } });
      store.dispatch.mockImplementation((thunk) => thunk(jest.fn()));
      store.getState.mockReturnValue({
        data: {
          eventFilter: { filter: { date_range: { lower: EVENT_FILTER_LOWER, upper: null } } },
          tracks: {},
        },
        view: {
          timeSliderState: { active: false },
          trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      });

      await fetchTracksIfNecessary(['subject-1']);

      expect(axios.get).toHaveBeenCalledWith(
        TRACKS_API_URL('subject-1'),
        expect.objectContaining({ params: { since: new Date('2026-09-07T07:00:00.000Z') } }),
      );
    });

    test('keeps deduplicating an id whose earlier request was superseded and cancelled', async () => {
      const trackedId = 'subject-1';

      fetchTracksIfNecessary([trackedId]);

      // A wider window supersedes the first request, cancelling it.
      store.getState.mockReturnValue({
        data: {
          eventFilter: { filter: { date_range: { lower: '2026-07-01T00:00:00.000Z', upper: null } } },
          tracks: {},
        },
        view: {
          timeSliderState: { active: true, virtualDate: VIRTUAL_DATE },
          trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      });
      fetchTracksIfNecessary([trackedId]);

      await settle();
      // Settling the superseded request must not clear the replacement's entry.
      await releaseOneRequest();

      fetchTracksIfNecessary([trackedId]);

      await settle();

      expect(store.dispatch).toHaveBeenCalledTimes(2);
    });

    test('does not start a second request for an id that is already in flight', async () => {
      fetchTracksIfNecessary(['subject-1', 'subject-2']);
      fetchTracksIfNecessary(['subject-1', 'subject-2']);

      await settle();

      expect(store.dispatch).toHaveBeenCalledTimes(2);
    });

    test('waits for the request already in flight rather than resolving before it lands', async () => {
      let hasResolved = false;

      fetchTracksIfNecessary(['subject-1']);
      fetchTracksIfNecessary(['subject-1']).then(() => {
        hasResolved = true;
      });

      await settle();

      expect(hasResolved).toBe(false);

      await releaseOneRequest();

      expect(hasResolved).toBe(true);
    });
  });

  describe('findTimeEnvelopeIndices', () => {
    const times = [
      '2026-09-11T16:00:00Z',
      '2026-09-11T15:00:00Z',
      '2026-09-11T14:00:00Z',
      '2026-09-11T13:00:00Z',
    ];

    test('keeps the most recent position when the window ends after it', () => {
      expect(findTimeEnvelopeIndices(times, '2026-09-11T13:00:00Z', '2026-09-12T10:00:00Z'))
        .toEqual({ from: 3, until: 0 });
    });

    test('keeps the most recent position when the window ends exactly on it', () => {
      expect(findTimeEnvelopeIndices(times, '2026-09-11T13:00:00Z', '2026-09-11T16:00:00Z'))
        .toEqual({ from: 3, until: 0 });
    });

    test('starts after the positions newer than the window', () => {
      expect(findTimeEnvelopeIndices(times, '2026-09-11T13:00:00Z', '2026-09-11T14:30:00Z'))
        .toEqual({ from: 3, until: 2 });
    });

    test('keeps nothing when every position is newer than the window', () => {
      expect(findTimeEnvelopeIndices(times, '2026-09-11T10:00:00Z', '2026-09-11T11:00:00Z').until)
        .toBe(times.length);
    });
  });
});
