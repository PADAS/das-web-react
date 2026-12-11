import { useId, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as MarkerFeedIcon } from '../../../../common/images/icons/marker-feed.svg';

import { EMPTY_VALUE } from '../../../../constants';
import { format, STANDARD_DATE_FORMAT } from '../../../../utils/datetime';
import {
  getDeviceStatusPropertiesForSubject,
  getSubjectLastPositionCoordinates,
  getSubjectLastUpdateTime,
} from '../../../../utils/subjects';
import { selectCoordinatesRepresentation } from '../../../../selectors/location';
import useJumpToLocation from '../../../../hooks/useJumpToLocation';
import useStringifyCoordinates from '../../../../hooks/useStringifyCoordinates';

import IconTooltip from '../../../../IconTooltip';
import TextCopyBtn from '../../../../TextCopyBtn';

import * as styles from './styles.module.scss';

const JUMP_TO_LOCATION_ZOOM = 17;

const Overview = ({ subject }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview.overview' });

  const jumpToLocation = useJumpToLocation();

  const coordinatesRepresentation = useSelector(selectCoordinatesRepresentation);

  const outsideBboxTooltipId = useId();
  const statusHeadingId = useId();

  const coordinates = getSubjectLastPositionCoordinates(subject);
  const deviceStatusProperties = getDeviceStatusPropertiesForSubject(subject);
  const lastUpdateTimeValue = getSubjectLastUpdateTime(subject);
  const lastUpdateTime = lastUpdateTimeValue ? new Date(lastUpdateTimeValue) : null;

  // DAS reports a subject whose status holds no position at 0, 0.
  const location = useMemo(
    () => coordinates && (coordinates[0] !== 0 || coordinates[1] !== 0)
      ? { latitude: coordinates[1], longitude: coordinates[0] }
      : null,
    [coordinates]
  );

  const { coordinatesString, outsideRepresentationBbox } = useStringifyCoordinates(location);

  const renderField = (label, value, className = '') => <div className={`${styles.field} ${className}`} key={label}>
    <dt className={styles.fieldLabel}>{label}</dt>

    <dd className={styles.fieldValue}>{value}</dd>
  </div>;

  return <div className={styles.overview}>
    <section aria-labelledby={statusHeadingId} className={styles.section}>
      <h3 className={styles.sectionLabel} id={statusHeadingId}>{t('statusTitle')}</h3>

      <dl className={styles.fields}>
        {renderField(t('lastUpdateLabel'), <>
          {lastUpdateTime
            ? <time dateTime={lastUpdateTime.toISOString()}>{format(lastUpdateTime, STANDARD_DATE_FORMAT)}</time>
            : EMPTY_VALUE}

          {!!location && <span className={styles.location}>
            <span
              aria-describedby={outsideRepresentationBbox ? outsideBboxTooltipId : undefined}
              className={styles.coordinates}
            >
              {coordinatesString}
            </span>

            {outsideRepresentationBbox && <IconTooltip
              aria-label={t('outsideBboxTooltipButtonLabel')}
              id={outsideBboxTooltipId}
              title={t('outsideBboxTooltipTitle', {
                crsName: coordinatesRepresentation.name,
                epsgCode: coordinatesRepresentation.code,
              })}
            />}

            <TextCopyBtn
              aria-label={t('copyCoordinatesButtonLabel')}
              className={styles.locationButton}
              successMessage={t('copyCoordinatesMessage')}
              text={coordinatesString}
              title={t('copyCoordinatesButtonLabel')}
            />

            <button
              aria-label={t('jumpToLocationButtonLabel')}
              className={styles.locationButton}
              onClick={() => jumpToLocation(coordinates, JUMP_TO_LOCATION_ZOOM)}
              title={t('jumpToLocationButtonLabel')}
              type="button"
            >
              <MarkerFeedIcon aria-hidden="true" />
            </button>
          </span>}
        </>, styles.lastUpdateField)}

        {deviceStatusProperties.map((deviceStatusProperty) => renderField(
          deviceStatusProperty.label,
          deviceStatusProperty.units
            ? `${deviceStatusProperty.value} ${deviceStatusProperty.units}`
            : `${deviceStatusProperty.value}`
        ))}
      </dl>
    </section>
  </div>;
};

export default Overview;
