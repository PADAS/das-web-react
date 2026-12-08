import { Provider } from 'react-redux';

import { mockStore } from '../__test-helpers/MockStore';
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
});
