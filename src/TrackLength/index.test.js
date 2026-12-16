import { Provider } from 'react-redux';

import { act, render, screen } from '../test-utils';
import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../utils/announcer';
import { isTrackRequestPending, subscribeToTrackRequests } from '../utils/tracks';
import { mockStore } from '../__test-helpers/MockStore';
import { selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod } from '../selectors/tracks';

import TrackLength from './';

jest.mock('../selectors/tracks', () => ({
  ...jest.requireActual('../selectors/tracks'),
  selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod: jest.fn(),
}));
jest.mock('../utils/tracks', () => ({
  ...jest.requireActual('../utils/tracks'),
  isTrackRequestPending: jest.fn(),
  subscribeToTrackRequests: jest.fn(),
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
  let trackRequestListeners;

  beforeEach(() => {
    trackRequestListeners = new Set();
    isTrackRequestPending.mockReturnValue(false);
    subscribeToTrackRequests.mockImplementation((listener) => {
      trackRequestListeners.add(listener);

      return () => trackRequestListeners.delete(listener);
    });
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
    const settleTrackRequest = () => {
      isTrackRequestPending.mockReturnValue(false);
      act(() => trackRequestListeners.forEach((listener) => listener()));
    };

    beforeEach(() => {
      isTrackRequestPending.mockReturnValue(true);
      selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([]);
    });

    test('shows a skeleton of the row', () => {
      render(renderTrackLength());

      expect(screen.getByTestId('trackLength-skeleton')).toBeInTheDocument();
    });

    test('announces that the track length is loading', () => {
      render(renderTrackLength());

      expect(screen.getByText('Loading the track length')).toBeInTheDocument();
      expect(announce).toHaveBeenCalledWith('Loading the track length', { delay: LOADING_ANNOUNCEMENT_DELAY });
    });

    test('replaces the skeleton with the length once the track loads', () => {
      const { rerender } = render(renderTrackLength());

      selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod.mockReturnValue([TRACK]);
      settleTrackRequest();
      rerender(renderTrackLength());

      expect(screen.queryByTestId('trackLength-skeleton')).not.toBeInTheDocument();
      expect(screen.getByText('11.12 kilometers')).toBeVisible();
    });

    test('removes the skeleton when the track loads with no positions to measure', () => {
      render(renderTrackLength());

      settleTrackRequest();

      expect(screen.queryByTestId('trackLength-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByText('Track length')).not.toBeInTheDocument();
    });

    test('removes the skeleton when the track request settles before it starts listening', () => {
      subscribeToTrackRequests.mockImplementation(() => {
        isTrackRequestPending.mockReturnValue(false);

        return () => {};
      });

      render(renderTrackLength());

      expect(screen.queryByTestId('trackLength-skeleton')).not.toBeInTheDocument();
    });

    test('shows a skeleton again when the track of the subject starts loading later', () => {
      isTrackRequestPending.mockReturnValue(false);
      render(renderTrackLength());

      isTrackRequestPending.mockReturnValue(true);
      act(() => trackRequestListeners.forEach((listener) => listener()));

      expect(screen.getByTestId('trackLength-skeleton')).toBeInTheDocument();
    });
  });
});
