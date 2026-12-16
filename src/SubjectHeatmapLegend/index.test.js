import { Provider } from 'react-redux';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';
import { TRACK_LENGTH_ORIGINS } from '../ducks/tracks';

import SubjectHeatmapLegend from './';

jest.mock('../store', () => ({}));

describe('SubjectHeatmapLegend', () => {
  let store;
  beforeEach(() => {
    store = {
      data: {
        eventFilter: { filter: { date_range: { lower: '2026-11-01T00:00:00.000Z', upper: null } } },
        subjectStore: {},
        tracks: {},
      },
      view: {
        heatmapSubjectIDs: [],
        timeSliderState: { active: false },
        trackSettings: {
          isTimeOfDayColoringActive: false,
          length: 21,
          origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
          sessionLengthAndOrigin: { length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
          timeOfDayTimeZone: null,
        },
      },
    };
  });

  const renderSubjectHeatmapLegend = () => render(<Provider store={mockStore(store)}>
    <SubjectHeatmapLegend onClose={jest.fn()} />
  </Provider>);

  test('shows the days of the track length set for the session', () => {
    renderSubjectHeatmapLegend();

    expect(screen.getByText(/over 3 days/)).toBeInTheDocument();
  });

  test('links the name of the lone subject in the heatmap to its page', () => {
    store.data.tracks = {
      'subject-id': {
        fetchedDateRange: { since: '2026-11-01T00:00:00.000Z' },
        points: { features: [], type: 'FeatureCollection' },
        track: {
          features: [{
            geometry: { coordinates: [[1, 0], [0, 0]], type: 'LineString' },
            properties: {
              coordinateProperties: { times: ['2026-11-05T00:00:00.000Z', '2026-11-02T00:00:00.000Z'] },
              id: 'subject-id',
              image: '/static/ranger.svg',
              title: 'Ranger 1',
            },
            type: 'Feature',
          }],
          type: 'FeatureCollection',
        },
      },
    };
    store.view.heatmapSubjectIDs = ['subject-id'];
    store.view.systemConfig = {
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
    };
    renderSubjectHeatmapLegend();

    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/subject-id');
  });
});
