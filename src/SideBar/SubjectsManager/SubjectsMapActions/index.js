import { useContext, useState } from 'react';
import { bbox } from '@turf/turf';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as FitScreenIcon } from '../../../common/images/icons/fit-screen.svg';
import { ReactComponent as MarkerFeedIcon } from '../../../common/images/icons/marker-feed.svg';
import { ReactComponent as TrackIcon } from '../../../common/images/icons/tracks_off.svg';
import heatmapIconUrl from '../../../common/images/icons/heatmap.svg?url';

import {
  addHeatmapSubjects,
  hideSubjectTracks,
  pinSubjectTracks,
  removeHeatmapSubjects,
  showSubjectTracks,
} from '../../../ducks/map-ui';
import { canShowTrackForSubject, getSubjectLastPositionCoordinates } from '../../../utils/subjects';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import {
  selectHeatmapSubjectIDSet,
  selectPinnedTrackSubjectIDSet,
  selectVisibleTrackSubjectIDSet,
} from '../../../selectors/subjects';
import { selectTrackTimeEnvelope } from '../../../selectors/tracks';
import { TrackerContext } from '../../../utils/analytics';
import useJumpToLocation from '../../../hooks/useJumpToLocation';

import KebabMenu from '../../../KebabMenu';

import * as styles from './styles.module.scss';

export const HEATMAP_STATES = { MIXED: 'mixed', OFF: 'off', ON: 'on' };

export const TRACK_STATES = {
  HIDDEN: 'hidden',
  MIXED: 'mixed',
  PARTIALLY_PINNED: 'partiallyPinned',
  PINNED: 'pinned',
  VISIBLE: 'visible',
};

const { HIDDEN, MIXED, PARTIALLY_PINNED, PINNED, VISIBLE } = TRACK_STATES;

// A pinned track is the fullest state, so only it reads as pressed outright.
const ARIA_PRESSED_BY_TRACK_STATE = {
  [HIDDEN]: 'false',
  [MIXED]: 'mixed',
  [PARTIALLY_PINNED]: 'mixed',
  [PINNED]: 'true',
  [VISIBLE]: 'mixed',
};

const ARIA_PRESSED_BY_HEATMAP_STATE = {
  [HEATMAP_STATES.MIXED]: 'mixed',
  [HEATMAP_STATES.OFF]: 'false',
  [HEATMAP_STATES.ON]: 'true',
};

const EMPTY_COORDINATES = [];
const EMPTY_TIMES = [];

const FIT_TO_TRACK_MAX_ZOOM = 17;

const countSubjectIdsInSet = (subjectIds, subjectIdSet) => subjectIds
  .filter((subjectId) => subjectIdSet.has(subjectId))
  .length;

const getHeatmapState = (subjectIds, heatmapSubjectIDSet) => {
  const heatmapSubjectCount = countSubjectIdsInSet(subjectIds, heatmapSubjectIDSet);

  if (!heatmapSubjectCount) {
    return HEATMAP_STATES.OFF;
  }
  return heatmapSubjectCount === subjectIds.length ? HEATMAP_STATES.ON : HEATMAP_STATES.MIXED;
};

// Only the positions the map draws, those within the track length, count.
const getTrackBoundsCorners = (subjectIds, tracks, trackTimeEnvelope) => {
  const fromTime = trackTimeEnvelope.from ? new Date(trackTimeEnvelope.from).getTime() : -Infinity;
  const untilTime = trackTimeEnvelope.until ? new Date(trackTimeEnvelope.until).getTime() : Infinity;
  const trackCoordinates = subjectIds.flatMap((subjectId) => {
    const trackFeature = tracks[subjectId]?.track.features[0];
    const times = trackFeature?.properties?.coordinateProperties?.times ?? EMPTY_TIMES;

    return (trackFeature?.geometry?.coordinates ?? EMPTY_COORDINATES).filter((_, index) => {
      const time = new Date(times[index]).getTime();

      return time >= fromTime && time <= untilTime;
    });
  });
  if (!trackCoordinates.length) {
    return null;
  }

  const trackBounds = bbox({ coordinates: trackCoordinates, type: 'MultiPoint' });

  return [[trackBounds[0], trackBounds[1]], [trackBounds[2], trackBounds[3]]];
};

const getTrackState = (subjectIds, pinnedTrackSubjectIDSet, visibleTrackSubjectIDSet) => {
  const pinnedTrackCount = countSubjectIdsInSet(subjectIds, pinnedTrackSubjectIDSet);
  const shownTrackCount = pinnedTrackCount + countSubjectIdsInSet(subjectIds, visibleTrackSubjectIDSet);

  if (!shownTrackCount) {
    return HIDDEN;
  }
  if (pinnedTrackCount === subjectIds.length) {
    return PINNED;
  }
  if (shownTrackCount === subjectIds.length) {
    return VISIBLE;
  }
  return pinnedTrackCount ? PARTIALLY_PINNED : MIXED;
};

const SubjectsMapActions = ({
  className = '',
  name,
  showsFitToTrackButton = false,
  showsJumpButton = true,
  subjects,
}) => {
  const dispatch = useDispatch();
  const store = useStore();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectsMapActions' });

  const jumpToLocation = useJumpToLocation();

  const trackableSubjectIds = subjects.filter(canShowTrackForSubject).map((subject) => subject.id);

  // Each row reads only its own state, so a toggle re-renders the rows it
  // changed rather than the whole list.
  const heatmapState = useSelector(
    (state) => getHeatmapState(trackableSubjectIds, selectHeatmapSubjectIDSet(state))
  );
  const trackState = useSelector((state) => getTrackState(
    trackableSubjectIds,
    selectPinnedTrackSubjectIDSet(state),
    selectVisibleTrackSubjectIDSet(state)
  ));

  const tracker = useContext(TrackerContext);

  const [isFetchingTracks, setIsFetchingTracks] = useState(false);

  const canTrack = trackableSubjectIds.length > 0;
  const lastPositionsCoordinates = subjects.map(getSubjectLastPositionCoordinates).filter(Boolean);
  const hasLocation = lastPositionsCoordinates.length > 0;
  const hasEnabledOption = canTrack || (showsJumpButton && hasLocation);
  const isSingleSubject = subjects.length === 1;

  const JumpIcon = isSingleSubject ? MarkerFeedIcon : FitScreenIcon;

  const fetchTracks = async () => {
    setIsFetchingTracks(true);

    try {
      await fetchTracksIfNecessary(trackableSubjectIds);
    } catch (error) {
      console.warn('error fetching the tracks of subjects', error);
    } finally {
      setIsFetchingTracks(false);
    }
  };

  const jumpToLastPositions = () => {
    if (lastPositionsCoordinates.length) {
      jumpToLocation(lastPositionsCoordinates.length === 1 ? lastPositionsCoordinates[0] : lastPositionsCoordinates);
    }
  };

  const onFitToTrackButtonClick = async () => {
    if (!isFetchingTracks) {
      await fetchTracks();

      const state = store.getState();
      const trackBoundsCorners = getTrackBoundsCorners(
        trackableSubjectIds,
        state.data.tracks,
        selectTrackTimeEnvelope(state)
      );

      // With no track in the track length, the map goes where it was last seen.
      if (trackBoundsCorners) {
        jumpToLocation(trackBoundsCorners, undefined, { maxZoom: FIT_TO_TRACK_MAX_ZOOM });
      } else {
        jumpToLastPositions();
      }

      tracker.track('Zoom to subject track bounds', `${trackableSubjectIds.length}`);
    }
  };

  const onHeatmapButtonClick = async () => {
    if (!isFetchingTracks) {
      if (heatmapState === HEATMAP_STATES.ON) {
        dispatch(removeHeatmapSubjects(...trackableSubjectIds));

        tracker.track('Remove subjects from the heatmap', `${trackableSubjectIds.length}`);
      } else {
        await fetchTracks();

        dispatch(addHeatmapSubjects(...trackableSubjectIds));

        tracker.track('Add subjects to the heatmap', `${trackableSubjectIds.length}`);
      }
    }
  };

  const onJumpButtonClick = () => {
    jumpToLastPositions();

    tracker.track('Jump to subjects', `${lastPositionsCoordinates.length}`);
  };

  const onTrackButtonClick = async () => {
    if (!isFetchingTracks) {
      if (trackState === PINNED) {
        dispatch(hideSubjectTracks(...trackableSubjectIds));

        tracker.track('Hide subject tracks', `${trackableSubjectIds.length}`);
      } else {
        await fetchTracks();

        // A row moves every track to the furthest state any of them reached.
        if (trackState === PARTIALLY_PINNED || trackState === VISIBLE) {
          dispatch(pinSubjectTracks(...trackableSubjectIds));

          tracker.track('Pin subject tracks', `${trackableSubjectIds.length}`);
        } else {
          dispatch(showSubjectTracks(...trackableSubjectIds));

          tracker.track('Show subject tracks', `${trackableSubjectIds.length}`);
        }
      }
    }
  };

  const renderHeatmapIcon = () => <img
    alt=""
    className={`${styles.heatmapIcon} ${styles[heatmapState]}`}
    src={heatmapIconUrl}
  />;

  return <div className={`${styles.subjectsMapActions} ${className}`}>
    <div className={styles.buttons}>
      <button
        aria-busy={isFetchingTracks}
        aria-label={t(`trackButtonLabel.${trackState}`, { count: subjects.length, name })}
        aria-pressed={ARIA_PRESSED_BY_TRACK_STATE[trackState]}
        className={`${styles.iconButton} ${styles.trackButton} ${styles[trackState]}`}
        disabled={!canTrack}
        onClick={onTrackButtonClick}
        title={t(`trackButtonLabel.${trackState}`, { count: subjects.length, name })}
        type="button"
      >
        <TrackIcon aria-hidden="true" />
      </button>

      <button
        aria-busy={isFetchingTracks}
        aria-label={t(`heatmapButtonLabel.${heatmapState}`, { name })}
        aria-pressed={ARIA_PRESSED_BY_HEATMAP_STATE[heatmapState]}
        className={styles.iconButton}
        disabled={!canTrack}
        onClick={onHeatmapButtonClick}
        title={t(`heatmapButtonLabel.${heatmapState}`, { name })}
        type="button"
      >
        {renderHeatmapIcon()}
      </button>

      {showsJumpButton && <button
        aria-label={t(isSingleSubject ? 'jumpToLocationButtonLabel' : 'fitToBoundsButtonLabel', { name })}
        className={styles.iconButton}
        disabled={!hasLocation}
        onClick={onJumpButtonClick}
        title={t(isSingleSubject ? 'jumpToLocationButtonLabel' : 'fitToBoundsButtonLabel', { name })}
        type="button"
      >
        <JumpIcon aria-hidden="true" />
      </button>}

      {showsFitToTrackButton && <button
        aria-busy={isFetchingTracks}
        aria-label={t('fitToTrackButtonLabel', { name })}
        className={styles.iconButton}
        disabled={!canTrack}
        onClick={onFitToTrackButtonClick}
        title={t('fitToTrackButtonLabel', { name })}
        type="button"
      >
        <FitScreenIcon aria-hidden="true" />
      </button>}
    </div>

    <KebabMenu
      align="end"
      aria-label={t('moreOptionsButtonLabel', { name })}
      className={styles.kebabMenu}
      disabled={!hasEnabledOption}
      isLoading={isFetchingTracks}
      title={t('moreOptionsButtonLabel', { name })}
    >
      <KebabMenu.Option disabled={!canTrack} onClick={onTrackButtonClick}>
        <TrackIcon aria-hidden="true" />

        {t(`trackButtonLabel.${trackState}`, { count: subjects.length, name })}
      </KebabMenu.Option>

      <KebabMenu.Option disabled={!canTrack} onClick={onHeatmapButtonClick}>
        {renderHeatmapIcon()}

        {t(`heatmapButtonLabel.${heatmapState}`, { name })}
      </KebabMenu.Option>

      {showsJumpButton && <KebabMenu.Option disabled={!hasLocation} onClick={onJumpButtonClick}>
        <JumpIcon aria-hidden="true" />

        {t(isSingleSubject ? 'jumpToLocationButtonLabel' : 'fitToBoundsButtonLabel', { name })}
      </KebabMenu.Option>}

      {showsFitToTrackButton && <KebabMenu.Option disabled={!canTrack} onClick={onFitToTrackButtonClick}>
        <FitScreenIcon aria-hidden="true" />

        {t('fitToTrackButtonLabel', { name })}
      </KebabMenu.Option>}
    </KebabMenu>
  </div>;
};

export default SubjectsMapActions;
