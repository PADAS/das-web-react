import { useContext, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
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

const SubjectsMapActions = ({ className = '', name, showsJumpButton = true, subjects }) => {
  const dispatch = useDispatch();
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
  const hasLocation = subjects.some((subject) => !!getSubjectLastPositionCoordinates(subject));
  const hasEnabledOption = canTrack || (showsJumpButton && hasLocation);
  const isSingleSubject = subjects.length === 1;

  const heatmapButtonLabel = t(`heatmapButtonLabel.${heatmapState}`, { name });
  const jumpButtonLabel = t(isSingleSubject ? 'jumpToLocationButtonLabel' : 'fitToBoundsButtonLabel', { name });
  const trackButtonLabel = t(`trackButtonLabel.${trackState}`, { count: subjects.length, name });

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
    const coordinates = subjects.map(getSubjectLastPositionCoordinates).filter(Boolean);

    jumpToLocation(coordinates.length === 1 ? coordinates[0] : coordinates);

    tracker.track('Jump to subjects', `${coordinates.length}`);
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
        aria-label={trackButtonLabel}
        aria-pressed={ARIA_PRESSED_BY_TRACK_STATE[trackState]}
        className={`${styles.iconButton} ${styles.trackButton} ${styles[trackState]}`}
        disabled={!canTrack}
        onClick={onTrackButtonClick}
        title={trackButtonLabel}
        type="button"
      >
        <TrackIcon aria-hidden="true" />
      </button>

      <button
        aria-busy={isFetchingTracks}
        aria-label={heatmapButtonLabel}
        aria-pressed={ARIA_PRESSED_BY_HEATMAP_STATE[heatmapState]}
        className={styles.iconButton}
        disabled={!canTrack}
        onClick={onHeatmapButtonClick}
        title={heatmapButtonLabel}
        type="button"
      >
        {renderHeatmapIcon()}
      </button>

      {showsJumpButton && <button
        aria-label={jumpButtonLabel}
        className={styles.iconButton}
        disabled={!hasLocation}
        onClick={onJumpButtonClick}
        title={jumpButtonLabel}
        type="button"
      >
        <JumpIcon aria-hidden="true" />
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

        {trackButtonLabel}
      </KebabMenu.Option>

      <KebabMenu.Option disabled={!canTrack} onClick={onHeatmapButtonClick}>
        {renderHeatmapIcon()}

        {heatmapButtonLabel}
      </KebabMenu.Option>

      {showsJumpButton && <KebabMenu.Option disabled={!hasLocation} onClick={onJumpButtonClick}>
        <JumpIcon aria-hidden="true" />

        {jumpButtonLabel}
      </KebabMenu.Option>}
    </KebabMenu>
  </div>;
};

export default SubjectsMapActions;
