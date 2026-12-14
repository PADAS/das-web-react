import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import {
  addHeatmapSubjects,
  hideSubjectTracks,
  pinSubjectTracks,
  removeHeatmapSubjects,
  showSubjectTracks,
} from '../../../ducks/map-ui';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen } from '../../../test-utils';
import { TRACK_LENGTH_ORIGINS } from '../../../ducks/tracks';
import { TrackerContext } from '../../../utils/analytics';
import useJumpToLocation from '../../../hooks/useJumpToLocation';

import SubjectsMapActions from './';

jest.mock('../../../ducks/map-ui', () => ({
  ...jest.requireActual('../../../ducks/map-ui'),
  addHeatmapSubjects: jest.fn(),
  hideSubjectTracks: jest.fn(),
  pinSubjectTracks: jest.fn(),
  removeHeatmapSubjects: jest.fn(),
  showSubjectTracks: jest.fn(),
}));
jest.mock('../../../hooks/useJumpToLocation', () => jest.fn());
jest.mock('../../../utils/tracks', () => ({
  ...jest.requireActual('../../../utils/tracks'),
  fetchTracksIfNecessary: jest.fn(),
}));

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const makeSubject = (id, coordinates = [10, 20], overrides = {}) => ({
  id,
  last_position: { geometry: { coordinates, type: 'Point' } },
  name: id,
  subject_subtype: 'ranger',
  subject_type: 'person',
  tracks_available: true,
  ...overrides,
});

const makeTrackData = (positions) => ({
  points: { features: [], type: 'FeatureCollection' },
  track: {
    features: [{
      geometry: { coordinates: positions.map((position) => position.coordinates), type: 'LineString' },
      properties: {
        coordinateProperties: {
          times: positions.map(
            (position) => new Date(Date.now() - position.daysAgo * DAY_IN_MILLISECONDS).toISOString()
          ),
        },
      },
      type: 'Feature',
    }],
    type: 'FeatureCollection',
  },
});

describe('SideBar - SubjectsManager - SubjectsMapActions', () => {
  let jumpToLocation;
  let store;
  let track;

  beforeEach(() => {
    addHeatmapSubjects.mockImplementation(() => () => {});
    fetchTracksIfNecessary.mockResolvedValue();
    hideSubjectTracks.mockImplementation(() => () => {});
    jumpToLocation = jest.fn();
    pinSubjectTracks.mockImplementation(() => () => {});
    removeHeatmapSubjects.mockImplementation(() => () => {});
    showSubjectTracks.mockImplementation(() => () => {});
    track = jest.fn();
    useJumpToLocation.mockReturnValue(jumpToLocation);

    store = {
      data: {
        eventFilter: { filter: { date_range: { lower: null } } },
        tracks: {
          'ranger-1': makeTrackData([{ coordinates: [11, 21], daysAgo: 1 }, { coordinates: [12, 22], daysAgo: 2 }]),
          'ranger-2': makeTrackData([{ coordinates: [31, 41], daysAgo: 2 }, { coordinates: [35, 45], daysAgo: 3 }]),
        },
      },
      view: {
        heatmapSubjectIDs: [],
        subjectTrackState: { pinned: [], visible: [] },
        timeSliderState: { active: false },
        trackSettings: { length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
      },
    };
  });

  const renderSubjectsMapActions = (props = {}) => render(
    <Provider store={mockStore(store)}>
      <TrackerContext.Provider value={{ track }}>
        <SubjectsMapActions
          name="Rangers"
          subjects={[makeSubject('ranger-1'), makeSubject('ranger-2', [30, 40])]}
          {...props}
        />
      </TrackerContext.Provider>
    </Provider>
  );

  describe('the track button', () => {
    test('shows the tracks of subjects whose tracks are hidden', async () => {
      renderSubjectsMapActions();

      const trackButton = screen.getByRole('button', { name: 'Show the tracks of Rangers' });

      expect(trackButton).toHaveAttribute('aria-pressed', 'false');

      await userEvent.click(trackButton);

      expect(fetchTracksIfNecessary).toHaveBeenCalledWith(['ranger-1', 'ranger-2']);
      expect(showSubjectTracks).toHaveBeenCalledWith('ranger-1', 'ranger-2');
      expect(track).toHaveBeenCalledWith('Show subject tracks', '2');
    });

    test('shows every track when only some of the tracks are shown', async () => {
      store.view.subjectTrackState.visible = ['ranger-1'];
      renderSubjectsMapActions();

      const trackButton = screen.getByRole('button', { name: 'Show every track of Rangers' });

      expect(trackButton).toHaveAttribute('aria-pressed', 'mixed');
      expect(trackButton).toHaveClass('mixed');

      await userEvent.click(trackButton);

      expect(showSubjectTracks).toHaveBeenCalledWith('ranger-1', 'ranger-2');
    });

    test('pins every track when some of the tracks are pinned and others hidden', async () => {
      store.view.subjectTrackState.pinned = ['ranger-1'];
      renderSubjectsMapActions();

      const trackButton = screen.getByRole('button', { name: 'Pin every track of Rangers' });

      expect(trackButton).toHaveAttribute('aria-pressed', 'mixed');
      expect(trackButton).toHaveClass('partiallyPinned');

      await userEvent.click(trackButton);

      expect(fetchTracksIfNecessary).toHaveBeenCalledWith(['ranger-1', 'ranger-2']);
      expect(pinSubjectTracks).toHaveBeenCalledWith('ranger-1', 'ranger-2');
      expect(showSubjectTracks).not.toHaveBeenCalled();
      expect(track).toHaveBeenCalledWith('Pin subject tracks', '2');
    });

    test('pins the tracks once every track is shown', async () => {
      store.view.subjectTrackState = { pinned: ['ranger-1'], visible: ['ranger-2'] };
      renderSubjectsMapActions();

      const trackButton = screen.getByRole('button', { name: 'Pin the tracks of Rangers' });

      expect(trackButton).toHaveClass('visible');

      await userEvent.click(trackButton);

      expect(pinSubjectTracks).toHaveBeenCalledWith('ranger-1', 'ranger-2');
      expect(track).toHaveBeenCalledWith('Pin subject tracks', '2');
    });

    test('hides the tracks once every track is pinned', async () => {
      store.view.subjectTrackState.pinned = ['ranger-1', 'ranger-2'];
      renderSubjectsMapActions();

      const trackButton = screen.getByRole('button', { name: 'Hide the tracks of Rangers' });

      expect(trackButton).toHaveAttribute('aria-pressed', 'true');
      expect(trackButton).toHaveClass('pinned');

      await userEvent.click(trackButton);

      expect(fetchTracksIfNecessary).not.toHaveBeenCalled();
      expect(hideSubjectTracks).toHaveBeenCalledWith('ranger-1', 'ranger-2');
      expect(track).toHaveBeenCalledWith('Hide subject tracks', '2');
    });

    test('names the track of a single subject in the singular', () => {
      renderSubjectsMapActions({ name: 'Ranger 1', subjects: [makeSubject('ranger-1')] });

      expect(screen.getByRole('button', { name: 'Show the track of Ranger 1' })).toBeInTheDocument();
    });

    test('names the track of a single subject in the singular even when it has none', () => {
      renderSubjectsMapActions({
        name: 'Ranger 1',
        subjects: [makeSubject('ranger-1', [10, 20], { tracks_available: false })],
      });

      expect(screen.getByRole('button', { name: 'Show the track of Ranger 1' })).toBeDisabled();
    });

    test('acts only on the subjects that have tracks', async () => {
      renderSubjectsMapActions({
        subjects: [makeSubject('ranger-1'), makeSubject('ranger-2', [30, 40], { tracks_available: false })],
      });

      await userEvent.click(screen.getByRole('button', { name: 'Show the tracks of Rangers' }));

      expect(showSubjectTracks).toHaveBeenCalledWith('ranger-1');
    });

    test('is disabled when no subject has a track', () => {
      renderSubjectsMapActions({
        subjects: [
          makeSubject('ranger-1', [10, 20], { tracks_available: false }),
          makeSubject('ranger-2', [30, 40], { tracks_available: false }),
        ],
      });

      expect(screen.getByRole('button', { name: 'Show the tracks of Rangers' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Add Rangers to the heatmap' })).toBeDisabled();
    });

    test('is busy while the tracks load, ignoring further clicks', async () => {
      let resolveTracks;
      fetchTracksIfNecessary.mockReturnValue(new Promise((resolve) => {
        resolveTracks = resolve;
      }));
      renderSubjectsMapActions();

      const trackButton = screen.getByRole('button', { name: 'Show the tracks of Rangers' });
      await userEvent.click(trackButton);

      expect(trackButton).toHaveAttribute('aria-busy', 'true');

      await userEvent.click(trackButton);
      resolveTracks();

      expect(await screen.findByRole('button', { name: 'Show the tracks of Rangers' }))
        .toHaveAttribute('aria-busy', 'false');
      expect(fetchTracksIfNecessary).toHaveBeenCalledTimes(1);
      expect(showSubjectTracks).toHaveBeenCalledTimes(1);
    });

    test('still shows the tracks when fetching them fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      fetchTracksIfNecessary.mockRejectedValue(new Error('Network error'));
      renderSubjectsMapActions();

      await userEvent.click(screen.getByRole('button', { name: 'Show the tracks of Rangers' }));

      expect(console.warn).toHaveBeenCalledWith('error fetching the tracks of subjects', expect.any(Error));
      expect(showSubjectTracks).toHaveBeenCalledWith('ranger-1', 'ranger-2');
    });
  });

  describe('the heatmap button', () => {
    test('adds the subjects to the heatmap when some of them are not in it', async () => {
      store.view.heatmapSubjectIDs = ['ranger-1'];
      renderSubjectsMapActions();

      const heatmapButton = screen.getByRole('button', { name: 'Add all of Rangers to the heatmap' });

      expect(heatmapButton).toHaveAttribute('aria-pressed', 'mixed');

      await userEvent.click(heatmapButton);

      expect(fetchTracksIfNecessary).toHaveBeenCalledWith(['ranger-1', 'ranger-2']);
      expect(addHeatmapSubjects).toHaveBeenCalledWith('ranger-1', 'ranger-2');
      expect(track).toHaveBeenCalledWith('Add subjects to the heatmap', '2');
    });

    test('removes the subjects from the heatmap when all of them are in it', async () => {
      store.view.heatmapSubjectIDs = ['ranger-1', 'ranger-2'];
      renderSubjectsMapActions();

      const heatmapButton = screen.getByRole('button', { name: 'Remove Rangers from the heatmap' });

      expect(heatmapButton).toHaveAttribute('aria-pressed', 'true');

      await userEvent.click(heatmapButton);

      expect(removeHeatmapSubjects).toHaveBeenCalledWith('ranger-1', 'ranger-2');
      expect(track).toHaveBeenCalledWith('Remove subjects from the heatmap', '2');
    });
  });

  describe('the jump button', () => {
    test('zooms to the positions of several subjects', async () => {
      renderSubjectsMapActions();

      await userEvent.click(screen.getByRole('button', { name: 'Zoom to Rangers bounds' }));

      expect(jumpToLocation).toHaveBeenCalledWith([[10, 20], [30, 40]]);
      expect(track).toHaveBeenCalledWith('Jump to subjects', '2');
    });

    test('jumps to the position of a single subject', async () => {
      renderSubjectsMapActions({ name: 'Ranger 1', subjects: [makeSubject('ranger-1')] });

      await userEvent.click(screen.getByRole('button', { name: 'Jump to Ranger 1' }));

      expect(jumpToLocation).toHaveBeenCalledWith([10, 20]);
    });

    test('is disabled when no subject has a position', () => {
      renderSubjectsMapActions({ subjects: [makeSubject('ranger-1', null, { last_position: null })] });

      expect(screen.getByRole('button', { name: 'Jump to Rangers' })).toBeDisabled();
    });

    test('offers to zoom to the bounds of a group with no subjects, disabled', () => {
      renderSubjectsMapActions({ subjects: [] });

      expect(screen.getByRole('button', { name: 'Zoom to Rangers bounds' })).toBeDisabled();
    });

    test('is left out when the jump is not wanted', () => {
      renderSubjectsMapActions({ showsJumpButton: false });

      expect(screen.queryByRole('button', { name: 'Zoom to Rangers bounds' })).not.toBeInTheDocument();
    });
  });

  describe('the fit to track button', () => {
    test('is left out unless it is wanted', () => {
      renderSubjectsMapActions();

      expect(screen.queryByRole('button', { name: 'Zoom to the track of Rangers' })).not.toBeInTheDocument();
    });

    test('fetches the tracks and zooms to their bounds', async () => {
      renderSubjectsMapActions({ showsFitToTrackButton: true });

      await userEvent.click(screen.getByRole('button', { name: 'Zoom to the track of Rangers' }));

      expect(fetchTracksIfNecessary).toHaveBeenCalledWith(['ranger-1', 'ranger-2']);
      expect(jumpToLocation).toHaveBeenCalledWith([[11, 21], [35, 45]], undefined, { maxZoom: 17 });
      expect(track).toHaveBeenCalledWith('Zoom to subject track bounds', '2');
    });

    test('leaves out the positions older than the track length', async () => {
      store.data.tracks['ranger-2'] = makeTrackData([
        { coordinates: [31, 41], daysAgo: 2 },
        { coordinates: [35, 45], daysAgo: 30 },
      ]);
      renderSubjectsMapActions({ showsFitToTrackButton: true });

      await userEvent.click(screen.getByRole('button', { name: 'Zoom to the track of Rangers' }));

      expect(jumpToLocation).toHaveBeenCalledWith([[11, 21], [31, 41]], undefined, { maxZoom: 17 });
    });

    test('jumps to the last position of the subject when its track has no positions', async () => {
      store.data.tracks = { 'ranger-1': makeTrackData([]) };
      renderSubjectsMapActions({
        name: 'Ranger 1',
        showsFitToTrackButton: true,
        subjects: [makeSubject('ranger-1')],
      });

      await userEvent.click(screen.getByRole('button', { name: 'Zoom to the track of Ranger 1' }));

      expect(jumpToLocation).toHaveBeenCalledWith([10, 20]);
    });

    test('jumps to the last position of the subject when its track has no positions in the track length', async () => {
      store.data.tracks = {
        'ranger-1': makeTrackData([{ coordinates: [15, 25], daysAgo: 30 }, { coordinates: [16, 26], daysAgo: 40 }]),
      };
      renderSubjectsMapActions({
        name: 'Ranger 1',
        showsFitToTrackButton: true,
        subjects: [makeSubject('ranger-1')],
      });

      await userEvent.click(screen.getByRole('button', { name: 'Zoom to the track of Ranger 1' }));

      expect(jumpToLocation).toHaveBeenCalledWith([10, 20]);
    });

    test('is disabled when no subject has a track', () => {
      renderSubjectsMapActions({
        showsFitToTrackButton: true,
        subjects: [makeSubject('ranger-1', [10, 20], { tracks_available: false })],
      });

      expect(screen.getByRole('button', { name: 'Zoom to the track of Rangers' })).toBeDisabled();
    });

    test('is repeated in the menu of more options', async () => {
      renderSubjectsMapActions({ showsFitToTrackButton: true });

      await userEvent.click(screen.getByRole('button', { name: 'More options for Rangers' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Zoom to the track of Rangers' }));

      expect(jumpToLocation).toHaveBeenCalledWith([[11, 21], [35, 45]], undefined, { maxZoom: 17 });
    });
  });

  describe('the menu of more options', () => {
    test('repeats the actions', async () => {
      renderSubjectsMapActions();

      await userEvent.click(screen.getByRole('button', { name: 'More options for Rangers' }));

      expect(screen.getByRole('menuitem', { name: 'Show the tracks of Rangers' })).toBeVisible();
      expect(screen.getByRole('menuitem', { name: 'Add Rangers to the heatmap' })).toBeVisible();

      await userEvent.click(screen.getByRole('menuitem', { name: 'Zoom to Rangers bounds' }));

      expect(jumpToLocation).toHaveBeenCalledWith([[10, 20], [30, 40]]);
    });

    test('is disabled when none of its actions can run', () => {
      renderSubjectsMapActions({ subjects: [] });

      expect(screen.getByRole('button', { name: 'More options for Rangers' })).toBeDisabled();
    });

    test('stays enabled while the jump can run, even with no track to show', () => {
      renderSubjectsMapActions({ subjects: [makeSubject('ranger-1', [10, 20], { tracks_available: false })] });

      expect(screen.getByRole('button', { name: 'More options for Rangers' })).toBeEnabled();
    });

    test('is disabled when the only action that could run is left out', () => {
      renderSubjectsMapActions({
        showsJumpButton: false,
        subjects: [makeSubject('ranger-1', [10, 20], { tracks_available: false })],
      });

      expect(screen.getByRole('button', { name: 'More options for Rangers' })).toBeDisabled();
    });
  });
});
