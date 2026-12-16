import { useEffect, useState } from 'react';
import { isCancel } from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { fetchObservationsForSubject } from '../ducks/observations';
import { getDeviceStatusPropertiesForSubject } from '../utils/subjects';
import { MAP_INTERACTION_CATEGORY } from '../utils/analytics';

import AddItemButton from '../AddItemButton';
import AdditionalDeviceProperties from '../AdditionalDeviceProperties';
import DateTime from '../DateTime';
import GpsFormatToggle from '../GpsFormatToggle';
import SubjectLink from '../SubjectLink';
import TimeAgo from '../TimeAgo';

import * as styles from './styles.module.scss';

const EMPTY_DEVICE_STATUS_PROPERTIES = [];

// Track times serialize as UTC and `recorded_at` with the tenant's offset, so the same
// instant differs as a string; a zero-width since==until query also returns nothing. The
// window is wider than the tolerance so a neighbouring observation can be rejected rather
// than being the only thing the query could have returned.
const OBSERVATION_QUERY_WINDOW_MS = 5000;
const MATCH_TOLERANCE_MS = 1000;

const TimepointPopup = ({ data }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('map-popups', { keyPrefix: 'timepointPopup' });

  const subject = useSelector((state) => state.data.subjectStore[data.properties.id]);

  // Unknown until the observation at the timepoint is matched.
  const [deviceStatusProperties, setDeviceStatusProperties] = useState(null);

  const subjectId = data.properties.id;
  const time = data.properties.time;
  const targetTime = time ? new Date(time).getTime() : NaN;
  const canMatchObservation = !!subjectId && !Number.isNaN(targetTime);
  const isLoadingDeviceStatusProperties = canMatchObservation && !deviceStatusProperties;

  useEffect(() => {
    let ignore = false;

    if (canMatchObservation) {
      (async () => {
        try {
          const { results } = await dispatch(fetchObservationsForSubject({
            subject_id: subjectId,
            since: new Date(targetTime - OBSERVATION_QUERY_WINDOW_MS).toISOString(),
            until: new Date(targetTime + OBSERVATION_QUERY_WINDOW_MS).toISOString(),
            page_size: 100,
          }));

          if (!ignore) {
            // An unparseable `recorded_at` measures as NaN, which would hold the
            // nearest slot, since it compares false against every distance.
            const candidates = (results ?? [])
              .map((observation) => ({
                distance: Math.abs(new Date(observation.recorded_at).getTime() - targetTime),
                observation,
              }))
              .filter(({ distance }) => !Number.isNaN(distance));

            const nearest = candidates.reduce(
              (closest, candidate) => !closest || candidate.distance < closest.distance ? candidate : closest,
              null
            );

            // Observations equally close to the point give no basis to pick one.
            const isAmbiguous = !!nearest
              && candidates.filter(({ distance }) => distance === nearest.distance).length > 1;

            const matchedObservation = !!nearest && !isAmbiguous && nearest.distance <= MATCH_TOLERANCE_MS
              ? nearest.observation
              : undefined;

            setDeviceStatusProperties(
              matchedObservation?.device_status_properties ?? EMPTY_DEVICE_STATUS_PROPERTIES
            );
          }
        } catch (error) {
          if (!ignore && !isCancel(error)) {
            console.warn('error fetching observation for track timepoint', error);

            setDeviceStatusProperties(EMPTY_DEVICE_STATUS_PROPERTIES);
          }
        }
      })();
    }

    return () => {
      ignore = true;
    };
  }, [canMatchObservation, dispatch, subjectId, targetTime]);

  return <>
    <div className={styles.header}>
      <div className={styles.titleRow}>
        <h6 className={styles.title}>
          <SubjectLink subject={data.properties}>{data.properties.title || data.properties.name}</SubjectLink>
        </h6>

        <AddItemButton
          analyticsMetadata={{ category: MAP_INTERACTION_CATEGORY, location: 'track timepoint' }}
          className={styles.addReport}
          reportData={{
            location: {
              latitude: data.geometry.coordinates[1],
              longitude: data.geometry.coordinates[0],
            },
            reportedById: subjectId,
            time,
          }}
          showLabel={false}
          variant="secondary"
        />
      </div>

      {time && <div className={styles.dateTimeRow}>
        <DateTime className={styles.dateTime} date={time} showElapsed={false} />

        <span>, </span>

        <TimeAgo className={styles.timeAgo} date={time} suffix={t('dateTimeSuffix')} />
      </div>}
    </div>

    <GpsFormatToggle
      className={styles.gpsFormatToggle}
      lngLat={{ latitude: data.geometry.coordinates[1], longitude: data.geometry.coordinates[0] }}
      name="timepointPopup-gpsFormatToggle"
    />

    <AdditionalDeviceProperties
      className={styles.additionalProperties}
      // The subject's latest readings tell how many the timepoint likely has.
      deviceStatusProperties={isLoadingDeviceStatusProperties
        ? getDeviceStatusPropertiesForSubject(subject)
        : deviceStatusProperties ?? EMPTY_DEVICE_STATUS_PROPERTIES}
      isLoading={isLoadingDeviceStatusProperties}
    />
  </>;
};

export default TimepointPopup;
