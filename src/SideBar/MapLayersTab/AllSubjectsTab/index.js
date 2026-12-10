import { useContext, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { addHeatmapSubjects, removeHeatmapSubjects } from '../../../ducks/map-ui';
import { canShowTrackForSubject } from '../../../utils/subjects';
import { fetchSubjects } from '../../../ducks/subjects';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import { hideSubjects, showSubjects } from '../../../ducks/map-layer-filter';
import { selectHeatmapSubjectIDSet, selectHiddenSubjectIDSet, selectNonGearSubjects } from '../../../selectors/subjects';
import { TrackerContext } from '../../../utils/analytics';

import AllSubjectsTabSkeleton from './Skeleton';
import CheckMark from '../../../Checkmark';
import DetailViewLoader from '../../DetailViewLoader';
import HeatmapToggleButton from '../../../HeatmapToggleButton';

import * as mapLayersStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const AllSubjectsTab = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.mapLayersTab.allSubjectsTab' });
  const { t: tLayerList } = useTranslation('layers', { keyPrefix: 'layerList' });

  const subjects = useSelector(selectNonGearSubjects);
  const subjectsStatus = useSelector((state) => state.data.subjectsStatus);

  const [isFetchingTracks, setIsFetchingTracks] = useState(false);

  const subjectIds = subjects.map((subject) => subject.id);
  const trackableSubjectIds = subjects.filter(canShowTrackForSubject).map((subject) => subject.id);

  const heatmapSubjectCount = useSelector((state) => {
    const heatmapSubjectIDSet = selectHeatmapSubjectIDSet(state);

    return trackableSubjectIds.filter((subjectId) => heatmapSubjectIDSet.has(subjectId)).length;
  });
  const hiddenSubjectCount = useSelector((state) => {
    const hiddenSubjectIDSet = selectHiddenSubjectIDSet(state);

    return subjectIds.filter((subjectId) => hiddenSubjectIDSet.has(subjectId)).length;
  });

  const tracker = useContext(TrackerContext);

  const areSubjectsPartiallyShown = hiddenSubjectCount > 0 && hiddenSubjectCount < subjectIds.length;
  const isHeatmapFullyShown = trackableSubjectIds.length > 0 && heatmapSubjectCount === trackableSubjectIds.length;

  const onVisibilityButtonClick = () => {
    if (hiddenSubjectCount === 0) {
      dispatch(hideSubjects(...subjectIds));

      tracker.track('Hide all subjects on the map', `${subjectIds.length}`);
    } else {
      dispatch(showSubjects(...subjectIds));

      tracker.track('Show all subjects on the map', `${subjectIds.length}`);
    }
  };

  const onHeatmapButtonClick = async () => {
    if (!isFetchingTracks) {
      if (isHeatmapFullyShown) {
        dispatch(removeHeatmapSubjects(...trackableSubjectIds));

        tracker.track('Remove all subjects from the heatmap', `${trackableSubjectIds.length}`);
      } else {
        setIsFetchingTracks(true);

        try {
          await fetchTracksIfNecessary(trackableSubjectIds);
        } catch (error) {
          console.warn('error fetching the tracks of every subject', error);
        } finally {
          setIsFetchingTracks(false);
        }

        dispatch(addHeatmapSubjects(...trackableSubjectIds));

        tracker.track('Add all subjects to the heatmap', `${trackableSubjectIds.length}`);
      }
    }
  };

  // Only the subjects request brings the subjects in no group.
  useEffect(() => {
    if (!subjectsStatus.isLoaded && !subjectsStatus.isLoading) {
      dispatch(fetchSubjects());
    }
  }, [dispatch, subjectsStatus.isLoaded, subjectsStatus.isLoading]);

  // Until every subject loads, the buttons would act on only some of them.
  if (!subjectsStatus.isLoaded) {
    return <DetailViewLoader className={mapLayersStyles.loader} label={tLayerList('subjectsLoadingLabel')}>
      <AllSubjectsTabSkeleton />
    </DetailViewLoader>;
  }
  return <div className={styles.allSubjectsTab}>
    <div className={styles.title}>
      <button
        aria-label={t('visibilityButtonLabel')}
        aria-pressed={areSubjectsPartiallyShown ? 'mixed' : hiddenSubjectCount === 0}
        className={styles.visibilityButton}
        onClick={onVisibilityButtonClick}
        type="button"
      >
        <CheckMark
          aria-hidden="true"
          fullyChecked={hiddenSubjectCount === 0}
          partiallyChecked={areSubjectsPartiallyShown}
        />
      </button>

      <h5>{t('title')}</h5>
    </div>

    <HeatmapToggleButton
      className={mapLayersStyles.toggleButton}
      disabled={!trackableSubjectIds.length}
      heatmapPartiallyVisible={heatmapSubjectCount > 0 && !isHeatmapFullyShown}
      heatmapVisible={isHeatmapFullyShown}
      loading={isFetchingTracks}
      onButtonClick={onHeatmapButtonClick}
      showLabel={false}
    />
  </div>;
};

export default AllSubjectsTab;
