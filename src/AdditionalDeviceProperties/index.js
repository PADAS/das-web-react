import { useCallback, useId } from 'react';
import { useTranslation } from 'react-i18next';

import useLocalStorage from '../hooks/useLocalStorage';

import LoadingStatus from '../LoadingStatus';
import Skeleton from '../Skeleton';

import * as styles from './styles.module.scss';

const STORAGE_KEY = 'showSubjectDetailsByDefault';
const LABEL_SKELETON_WIDTHS = ['3rem', '2.5rem', '3.75rem', '2.25rem'];
const NO_VALUE_PLACEHOLDER = '—';
const TOGGLEABLE_PROPERTY_COUNT = 2;
const VALUE_SKELETON_WIDTHS = ['4rem', '2.25rem', '3.25rem', '2.75rem', '3.75rem'];

// While loading, the given properties only stand in for how many will load.
const AdditionalDeviceProperties = ({
  className = '',
  deviceStatusProperties = [],
  isLoading = false,
  isStaticSubject = false,
  isTimeSliderActive = false,
}) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectPopup' });

  const additionalPropsListId = useId();

  const [additionalPropsToggledOn, setAdditionalPropsToggledOn] = useLocalStorage(STORAGE_KEY, false);

  // A subject's properties reach the popup as a JSON string that can decode to null.
  const properties = Array.isArray(deviceStatusProperties) ? deviceStatusProperties : [];

  const hasAdditionalDeviceProps = !!properties.length;
  const additionalPropsShouldBeToggleable = hasAdditionalDeviceProps
    && properties.length > TOGGLEABLE_PROPERTY_COUNT
    && !isStaticSubject;
  const showAdditionalProps = hasAdditionalDeviceProps
    && (additionalPropsShouldBeToggleable ? additionalPropsToggledOn : true);

  const toggleShowAdditionalProperties = useCallback(
    () => setAdditionalPropsToggledOn((toggledOn) => !toggledOn),
    [setAdditionalPropsToggledOn]
  );

  const renderPropertyValue = ({ units, value }) => {
    if (isTimeSliderActive) return <span>{t('noHistoricalDataSpan')}</span>;

    if (value === null || value === undefined) {
      return <span data-testid="additional-props-value">{NO_VALUE_PLACEHOLDER}</span>;
    }

    return <span data-testid="additional-props-value">
      {value.toString()}

      <span> {units}</span>
    </span>;
  };

  if (!hasAdditionalDeviceProps) return null;

  if (isLoading) {
    return <LoadingStatus
      className={`${className} ${styles.skeleton}`}
      data-testid="additionalDeviceProperties-skeleton"
      label={t('detailsLoadingLabel')}
    >
      {additionalPropsShouldBeToggleable && <Skeleton className={styles.toggleAdditionalPropsSkeleton} />}

      {showAdditionalProps && <ul aria-hidden="true" className={styles.additionalProperties}>
        {properties.map((_, index) => <li data-testid="additionalDeviceProperties-skeletonRow" key={index}>
          <Skeleton
            className={styles.text}
            style={{ width: LABEL_SKELETON_WIDTHS[index % LABEL_SKELETON_WIDTHS.length] }}
          />

          <Skeleton
            className={styles.text}
            style={{ width: VALUE_SKELETON_WIDTHS[index % VALUE_SKELETON_WIDTHS.length] }}
          />
        </li>)}
      </ul>}
    </LoadingStatus>;
  }

  return <div className={className}>
    {additionalPropsShouldBeToggleable && <button
      aria-controls={additionalPropsListId}
      aria-expanded={additionalPropsToggledOn}
      className={styles.toggleAdditionalProps}
      data-testid="additional-props-toggle-btn"
      onClick={toggleShowAdditionalProperties}
      type="button"
      >
      {t(`additionalPropsButton.${additionalPropsToggledOn ? 'fewer' : 'more'}`)}
    </button>}

    <ul
      className={`${styles.additionalProperties} ${isTimeSliderActive ? styles.disabled : ''}`}
      data-testid="additional-props"
      hidden={!showAdditionalProps}
      id={additionalPropsListId}
      >
      {properties.map((deviceStatusProperty, index) => <li
        key={`${deviceStatusProperty.label}-${index}`}
      >
        <strong>{deviceStatusProperty.label}</strong>

        {renderPropertyValue(deviceStatusProperty)}
      </li>)}
    </ul>
  </div>;
};

export default AdditionalDeviceProperties;
