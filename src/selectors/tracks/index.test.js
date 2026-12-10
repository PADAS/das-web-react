import {
  selectTrackSettings,
  selectTrackTimeEnvelope,
  selectHeatmapSubjectTracksTrimmedToTrackTimeEnvelope,
  selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod,
} from './';
import { COLOR_TOKENS } from '../../utils/colors';
import { setDisplayTimeZone } from '../../utils/datetime';
import { TRACK_LENGTH_ORIGINS } from '../../ducks/tracks';

jest.mock('../../store', () => ({}));

describe('Selectors - Tracks', () => {
  let state;
  beforeEach(() => {
    state = {
      data: {
        eventFilter: {
          filter: {
            date_range: {
              lower: '2020-01-01T06:00:00.000Z',
            },
          },
        },
        tracks: {},
      },
      view: {
        heatmapSubjectIDs: [],
        subjectTrackState: {
          pinned: [],
          visible: [],
        },
        timeSliderState: {
          active: false,
        },
        trackSettings: {
          isTimeOfDayColoringActive: false,
          length: 21,
          origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
          timeOfDayTimeZone: null,
        },
      },
    };
  });

  describe('selectTrackSettings', () => {
    test('shows the length and origin set for the session over the user\'s own', () => {
      state.view.trackSettings.sessionLengthAndOrigin = { length: 3, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER };

      expect(selectTrackSettings(state)).toMatchObject({ length: 3, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER });
    });

    test('shows the user\'s own length and origin without a session', () => {
      expect(selectTrackSettings(state)).toMatchObject({ length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH });
    });
  });

  describe('selectTrackTimeEnvelope', () => {
    beforeAll(() => {
      jest.useFakeTimers().setSystemTime(new Date('2021-01-01'));
    });

    test('reaches back the length set for the session', () => {
      state.view.trackSettings.sessionLengthAndOrigin = { length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH };

      expect(selectTrackTimeEnvelope(state)).toEqual({ from: new Date('2020-12-29T00:00:00.000Z'), until: null });
    });

    test('builds the track time envelope from the time slider virtual date', () => {
      state.view.timeSliderState = {
        active: true,
        virtualDate: '2020-06-01T06:00:00.000Z',
      };
      expect(selectTrackTimeEnvelope(state)).toEqual({
        from: new Date('2020-05-11T06:00:00.000Z'),
        until: '2020-06-01T06:00:00.000Z',
      });
    });

    test('builds the track time envelope when the time slider is active without a virtual date', () => {
      state.view.timeSliderState = {
        active: true,
        virtualDate: null,
      };
      expect(selectTrackTimeEnvelope(state)).toEqual({
        from: new Date('2020-12-11T00:00:00.000Z'),
        until: null,
      });
    });

    test('reaches back to the event filter when the session follows it', () => {
      state.view.trackSettings.sessionLengthAndOrigin = { length: 3, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER };

      expect(selectTrackTimeEnvelope(state)).toEqual({ from: new Date('2020-01-01T00:00:00.000Z'), until: null });
    });

    test('builds the track time envelope when the time slider is inactive', () => {
      expect(selectTrackTimeEnvelope(state)).toEqual({
        from: new Date('2020-12-11T00:00:00.000Z'),
        until: null,
      });
    });

    describe('with a display time zone', () => {
      beforeEach(() => {
        jest.setSystemTime(new Date('2021-01-01T03:00:00.000Z'));
        setDisplayTimeZone('America/Los_Angeles');
      });

      afterEach(() => {
        jest.setSystemTime(new Date('2021-01-01'));
        setDisplayTimeZone(null);
      });

      test('counts the days of a track that starts with the event filter in the display time zone', () => {
        state.data.eventFilter.filter.date_range.lower = '2020-12-25T08:00:00.000Z';
        state.view.trackSettings.origin = TRACK_LENGTH_ORIGINS.EVENT_FILTER;

        expect(selectTrackTimeEnvelope(state)).toEqual({
          from: new Date('2020-12-26T03:00:00.000Z'),
          until: null,
        });
      });

      test('subtracts the track length from the virtual date in the display time zone across a clock change', () => {
        state.data.eventFilter.filter.date_range.lower = '2026-01-01T00:00:00.000Z';
        state.view.timeSliderState = {
          active: true,
          virtualDate: '2026-03-20T19:00:00.000Z',
        };

        expect(selectTrackTimeEnvelope(state).from).toEqual(new Date('2026-02-27T20:00:00.000Z'));
      });
    });
  });

  describe('selectHeatmapSubjectTracksTrimmedToTrackTimeEnvelope', () => {
    beforeAll(() => {
      jest.useFakeTimers().setSystemTime(new Date('2021-01-01'));
    });

    test('builds the subject tracks from the subjects with heatmap active trimmed to the time envelope', () => {
      state.view.heatmapSubjectIDs = ['123'];
      state.data.tracks = {
        123: {
          points: {
            features: [],
          },
          track: {
            features: [{
              geometry: {
                coordinates: [[-23.91673, 70.893701]]
              },
              properties: {
                coordinateProperties: {
                  times: ['2020-12-15T00:00:00.000Z'],
                },
              },
            }],
          },
        },
      };
      expect(selectHeatmapSubjectTracksTrimmedToTrackTimeEnvelope(state))
        .toEqual([{
          indices: {
            from: 0,
          },
          points: {
            features: [],
          },
          track: {
            features: [{
              geometry: {
                coordinates: [[-23.91673, 70.893701]],
              },
              properties: {
                coordinateProperties: {
                  times: ['2020-12-15T00:00:00.000Z'],
                },
              },
            }],
          },
        }]);
    });

    test('leaves out a subject whose track came back with no positions', () => {
      state.view.heatmapSubjectIDs = ['123'];
      state.data.tracks = {
        123: {
          points: { features: [], type: 'FeatureCollection' },
          track: { features: [], type: 'FeatureCollection' },
        },
      };

      expect(selectHeatmapSubjectTracksTrimmedToTrackTimeEnvelope(state)).toEqual([]);
    });
  });

  describe('selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod', () => {
    beforeAll(() => {
      jest.useFakeTimers().setSystemTime(new Date('2021-01-01'));
    });

    test('leaves out a subject whose track came back with no positions', () => {
      state.view.subjectTrackState.visible = ['123'];
      state.data.tracks = {
        123: {
          points: { features: [], type: 'FeatureCollection' },
          track: { features: [], type: 'FeatureCollection' },
        },
      };

      expect(selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod(state)).toEqual([]);
    });

    test('builds the subject tracks from the subjects with tracks active trimmed to the time envelope', () => {
      state.view.subjectTrackState.visible = ['123'];
      state.view.trackSettings.isTimeOfDayColoringActive = false;
      state.data.tracks = {
        123: {
          points: {
            features: [],
          },
          track: {
            features: [{
              geometry: {
                coordinates: [[-23.91673, 70.893701]]
              },
              properties: {
                coordinateProperties: {
                  times: ['2020-12-15T00:00:00.000Z'],
                },
              },
            }],
          },
        },
      };
      expect(selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod(state))
        .toEqual([{
          indices: {
            from: 0,
          },
          points: {
            features: [],
          },
          track: {
            features: [{
              geometry: {
                coordinates: [[-23.91673, 70.893701]],
              },
              properties: {
                coordinateProperties: {
                  times: ['2020-12-15T00:00:00.000Z'],
                },
              },
            }],
          },
        }]);
    });

    test('builds the subject tracks with trimmed to the time envelope and track segments', () => {
      state.view.subjectTrackState.visible = ['123'];
      state.view.trackSettings.isTimeOfDayColoringActive = true;
      state.view.trackSettings.timeOfDayTimeZone = 'America/Monterrey';
      state.data.tracks = {
        123: {
          points: {
            features: [],
          },
          track: {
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
                  ]
                },
                'properties': {
                  'coordinateProperties': {
                    'times': [
                      '2025-02-27T21:42:01+00:00',
                      '2025-02-24T06:06:05+00:00',
                    ]
                  }
                }
              }
            ]
          },
        },
      };
      expect(selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod(state))
        .toEqual([
          {
            'track': {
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
                      ]
                    ]
                  },
                  'properties': {
                    'coordinateProperties': {
                      'times': [
                        '2025-02-27T21:42:01+00:00',
                        '2025-02-24T06:06:05+00:00'
                      ]
                    }
                  }
                }
              ]
            },
            'points': {
              'features': [

              ]
            },
            'indices': {
              'from': 1
            },
            'trackSegments': {
              'type': 'FeatureCollection',
              'features': [
                {
                  'type': 'Feature',
                  'properties': {
                    'startColor': COLOR_TOKENS['ui-data-sequential-sequential-2'],
                    'endColor': COLOR_TOKENS['ui-data-sequential-sequential-5'],
                    'startTime': '2025-02-27T21:42:01+00:00',
                    'endTime': '2025-02-24T06:06:05+00:00'
                  },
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
                      ]
                    ]
                  }
                }
              ]
            }
          }
        ]);
    });
  });
});
