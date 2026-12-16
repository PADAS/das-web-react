import { memo, useCallback, useEffect, useRef, useState } from 'react';
import isPlainObject from 'lodash/isPlainObject';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { fetchFeature } from '../ducks/features';
import { hidePopup } from '../ducks/popup';
import { MAP_INTERACTION_CATEGORY } from '../utils/analytics';
import { selectStoredFeature } from '../selectors/features';

import AddItemButton from '../AddItemButton';
import FeatureGeometryIcon from '../FeatureGeometryIcon';
import GpsFormatToggle from '../GpsFormatToggle';
import LoadingStatus from '../LoadingStatus';
import Skeleton from '../Skeleton';

import * as styles from './styles.module.scss';

const ATTRIBUTE_SKELETONS = [
  { keyWidth: '2.75rem', valueWidth: '4.5rem' },
  { keyWidth: '4rem', valueWidth: '3.25rem' },
  { keyWidth: '3.25rem', valueWidth: '5.5rem' },
];
const EMPTY_ATTRIBUTES = {};
const NO_VALUE_PLACEHOLDER = '—';

const isPrimitive = (value) => value === null || typeof value !== 'object';

const isStructured = (value) => !isPrimitive(value) && !(Array.isArray(value) && value.every(isPrimitive));

const formatAttributeValue = (value, t) => {
  if (typeof value === 'boolean') return t(value ? 'trueValueLabel' : 'falseValueLabel');

  if (value === null || value === '') return NO_VALUE_PLACEHOLDER;

  if (isStructured(value)) return JSON.stringify(value, null, 2);

  return Array.isArray(value) ? value.map((item) => formatAttributeValue(item, t)).join(', ') : String(value);
};

const FeatureSymbolPopup = ({ data, id }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('map-popups', { keyPrefix: 'featureSymbolPopup' });

  const storedFeature = useSelector((state) => selectStoredFeature(state, data.properties.id));

  const attributesRegionRef = useRef();

  const [isAttributesRegionScrollable, setIsAttributesRegionScrollable] = useState(false);

  const attributeEntries = Object.entries(
    isPlainObject(storedFeature?.attributes) ? storedFeature.attributes : EMPTY_ATTRIBUTES
  );
  const featureId = data.properties.id;
  const hasStoredAttributes = storedFeature?.attributes !== undefined;
  // Before the request starts too, so the popup never opens without its rows.
  const isLoadingAttributes = !!featureId && !hasStoredAttributes && !storedFeature?.hasError;

  const onComplete = useCallback(() => dispatch(hidePopup(id)), [dispatch, id]);

  // Tiles flatten attributes into the other properties, so ask the API.
  useEffect(() => {
    if (featureId) {
      dispatch(fetchFeature(featureId));
    }
  }, [dispatch, featureId]);

  useEffect(() => {
    const attributesRegion = attributesRegionRef.current;

    if (attributesRegion) {
      const updateIsAttributesRegionScrollable = () => setIsAttributesRegionScrollable(
        attributesRegion.scrollHeight > attributesRegion.clientHeight
      );
      const resizeObserver = new ResizeObserver(updateIsAttributesRegionScrollable);

      updateIsAttributesRegionScrollable();
      resizeObserver.observe(attributesRegion);
      resizeObserver.observe(attributesRegion.firstElementChild);

      return () => resizeObserver.disconnect();
    }
  }, [storedFeature?.attributes]);

  return <>
    <h4 className={styles.title}>
      <FeatureGeometryIcon className={styles.titleIcon} geometryType={data.geometryType} />

      <span className={styles.titleText}>{data.properties.title || data.properties.name}</span>
    </h4>

    <GpsFormatToggle
      lngLat={{ latitude: data.coordinates[1], longitude: data.coordinates[0] }}
      name="featureLayer-featureSymbolPopup-gpsFormatToggle"
    />

    {!!attributeEntries.length && <div
      aria-label={t('attributesRegionLabel')}
      className={styles.attributes}
      ref={attributesRegionRef}
      role="region"
      tabIndex={isAttributesRegionScrollable ? 0 : undefined}
    >
      <dl className={styles.attributesList}>
        {attributeEntries.map(([attributeKey, attributeValue]) => <div
          className={`${styles.attribute} ${isStructured(attributeValue) ? styles.structured : ''}`}
          key={attributeKey}
        >
          <dt>{attributeKey}</dt>

          <dd>{formatAttributeValue(attributeValue, t)}</dd>
        </div>)}
      </dl>
    </div>}

    {isLoadingAttributes && <LoadingStatus className={styles.attributes} label={t('attributesLoadingLabel')}>
      <div
        aria-hidden="true"
        className={`${styles.attributesList} ${styles.attributesSkeleton}`}
        data-testid="featureSymbolPopup-attributesSkeleton"
      >
        {ATTRIBUTE_SKELETONS.map((attributeSkeleton) => <div
          className={styles.attribute}
          key={attributeSkeleton.keyWidth}
        >
          <Skeleton className={styles.attributeText} style={{ width: attributeSkeleton.keyWidth }} />

          <Skeleton className={styles.attributeText} style={{ width: attributeSkeleton.valueWidth }} />
        </div>)}
      </div>
    </LoadingStatus>}

    <div role="status">
      {!!storedFeature?.hasError && !hasStoredAttributes && <p className={styles.attributesError}>
        {t('attributesErrorMessage')}
      </p>}
    </div>

    <hr />

    <AddItemButton
      analyticsMetadata={{ category: MAP_INTERACTION_CATEGORY, location: 'feature popup' }}
      formProps={{ onSaveSuccess: onComplete, onSaveError: onComplete }}
      reportData={{ location: { latitude: data.coordinates[1], longitude: data.coordinates[0] } }}
      showLabel={false}
      variant="secondary"
    />
  </>;
};

export default memo(FeatureSymbolPopup);
