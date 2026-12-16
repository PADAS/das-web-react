import { useEffect, useState } from 'react';
import { length } from '@turf/turf';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { getPendingTrackRequest } from '../utils/tracks';
import { selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod } from '../selectors/tracks';

import Skeleton from '../Skeleton';

import * as styles from './styles.module.scss';

const TrackLength = ({ className = '', trackId }) => {
  const { t } = useTranslation('tracks', { keyPrefix: 'trackLength' });

  const tracks = useSelector(selectSubjectTracksTrimmedToTrackTimeEnvelopeWithTimeOfDayPeriod);

  const [isTrackLoading, setIsTrackLoading] = useState(() => !!getPendingTrackRequest(trackId));

  const trackFeature = tracks.find(({ track }) => track?.features[0].properties.id === trackId)?.track.features[0];

  useEffect(() => {
    getPendingTrackRequest(trackId)?.finally(() => setIsTrackLoading(false));
  }, [trackId]);

  // A track that loads with no positions in the track length has no row.
  if (!trackFeature && !isTrackLoading) {
    return null;
  }

  return trackFeature ? <div className={className}>
    <span>
      <strong>{t('title')}</strong>
    </span>

    <span>{t('length', { length: length(trackFeature).toFixed(2) })}</span>
  </div> : <div aria-hidden="true" className={`${className} ${styles.skeleton}`} data-testid="trackLength-skeleton">
    <Skeleton className={`${styles.text} ${styles.title}`} />

    <Skeleton className={`${styles.text} ${styles.length}`} />
  </div>;
};

export default TrackLength;
