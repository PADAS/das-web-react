import { Provider } from 'react-redux';

import { act, render, screen } from '../test-utils';
import { getPendingTrackRequest } from '../utils/tracks';
import { mockStore } from '../__test-helpers/MockStore';
import { selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod } from '../selectors/tracks';

import TrackLength from './';

jest.mock('../selectors/tracks', () => ({
  ...jest.requireActual('../selectors/tracks'),
  selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod: jest.fn(),
}));
jest.mock('../utils/tracks', () => ({
  ...jest.requireActual('../utils/tracks'),
  getPendingTrackRequest: jest.fn(),
}));

const TRACK = {
  track: {
    features: [{
      geometry: { coordinates: [[0, 0], [0, 0.1]], type: 'LineString' },
      properties: { id: 'subject-id' },
      type: 'Feature',
    }],
    type: 'FeatureCollection',
  },
};

describe('TrackLength', () => {
  beforeEach(() => {
    getPendingTrackRequest.mockReturnValue(null);
    selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([TRACK]);
  });

  const renderTrackLength = () => <Provider store={mockStore({})}>
    <TrackLength trackId="subject-id" />
  </Provider>;

  test('shows the length of the shown track', () => {
    render(renderTrackLength());

    expect(screen.getByText('11.12 kilometers')).toBeVisible();
  });

  test('does not render when the track of the subject is not shown', () => {
    selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([]);

    render(renderTrackLength());

    expect(screen.queryByText('Track length')).not.toBeInTheDocument();
  });

  test('stops rendering when the track of the subject is hidden', () => {
    const { rerender } = render(renderTrackLength());

    selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([]);
    rerender(renderTrackLength());

    expect(screen.queryByText('Track length')).not.toBeInTheDocument();
  });

  describe('while the track loads', () => {
    let resolveTrackRequest;
    beforeEach(() => {
      getPendingTrackRequest.mockReturnValue(new Promise((resolve) => {
        resolveTrackRequest = resolve;
      }));
      selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([]);
    });

    test('shows a skeleton of the row', () => {
      render(renderTrackLength());

      expect(screen.getByTestId('trackLength-skeleton')).toHaveAttribute('aria-hidden', 'true');
    });

    test('replaces the skeleton with the length once the track loads', async () => {
      const { rerender } = render(renderTrackLength());

      selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([TRACK]);
      await act(async () => resolveTrackRequest());
      rerender(renderTrackLength());

      expect(screen.queryByTestId('trackLength-skeleton')).not.toBeInTheDocument();
      expect(screen.getByText('11.12 kilometers')).toBeVisible();
    });

    test('removes the skeleton when the track loads with no positions to measure', async () => {
      render(renderTrackLength());

      await act(async () => resolveTrackRequest());

      expect(screen.queryByTestId('trackLength-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByText('Track length')).not.toBeInTheDocument();
    });
  });
});
