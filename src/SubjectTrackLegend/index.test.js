import { Provider } from 'react-redux';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';
import {
  selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod,
  selectTrackTimeEnvelope,
} from '../selectors/tracks';

import SubjectTrackLegend from '.';

jest.mock('../selectors/tracks', () => ({
  ...jest.requireActual('../selectors/tracks'),
  selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod: jest.fn(),
  selectTrackTimeEnvelope: jest.fn(),
}));

describe('SubjectTrackLegend', () => {
  const SUBJECT_ID = 'subject-id';

  const subjectTracks = {
    points: { features: [{}, {}], type: 'FeatureCollection' },
    track: {
      features: [{
        geometry: { coordinates: [[1, 0], [0, 0]], type: 'LineString' },
        properties: { id: SUBJECT_ID, image: '/static/ranger.svg', title: 'Maya Chen' },
        type: 'Feature',
      }],
      type: 'FeatureCollection',
    },
  };

  let store;
  beforeEach(() => {
    selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([subjectTracks]);
    selectTrackTimeEnvelope.mockReturnValue({ from: '2020-01-01T00:00:00.000Z', until: '2020-01-05T00:00:00.000Z' });

    store = {
      data: { subjectStore: {} },
      view: {
        subjectTrackState: { pinned: [], visible: [SUBJECT_ID] },
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
          previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
        },
        trackSettings: { isTimeOfDayColoringActive: false },
      },
    };
  });

  const renderSubjectTrackLegend = () => render(<Provider store={mockStore(store)}><SubjectTrackLegend /></Provider>);

  test('links the title of a tracked subject to its page', () => {
    renderSubjectTrackLegend();

    expect(screen.getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', `/subjects/${SUBJECT_ID}`);
  });

  test('does not link the title of a tracked subject while subject pages are off', () => {
    store.view.systemConfig.previewFeatures = {};
    renderSubjectTrackLegend();

    expect(screen.getByText('Maya Chen')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Maya Chen' })).not.toBeInTheDocument();
  });
});
