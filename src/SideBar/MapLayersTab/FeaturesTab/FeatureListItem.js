import { memo, useContext } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { center, bboxPolygon } from '@turf/turf';

import { BREAKPOINTS } from '../../../constants';
import { calcSidebarPaddingLeft, clampMapPaddingLeft } from '../../../utils/map';
import getWindowLocation from '../../../utils/getWindowLocation';
import { selectOtusTabWidth } from '../../../selectors/otus';
import { setMapFeatureHighlightIDs } from '../../../ducks/mapFeatureHighlight';
import { showFeatures } from '../../../ducks/map-layer-filter';
import { showPopup } from '../../../ducks/popup';
import { trackEventFactory, MAP_LAYERS_CATEGORY } from '../../../utils/analytics';
import { useMatchMedia } from '../../../hooks';

import { ReactComponent as GeofenceIcon } from '../../../common/images/icons/geofence-analyzer-icon.svg';
import { ReactComponent as ProximityIcon } from '../../../common/images/icons/proximity-analyzer-icon.svg';
import FeatureGeometryIcon from '../../../FeatureGeometryIcon';
import LocationJumpButton from '../../../LocationJumpButton';
import { SYMBOLS_LAYER_ID, POLYGONS_LAYER_ID, LINES_LAYER_ID } from '../../../SpatialFeaturesLayer';

import { MapContext } from '../../../MapContext';

import * as styles from '../styles.module.scss';

const ANALYZER_ICON_STYLE = { height: '2rem', stroke: 'var(--er-ui-icons)', width: '2rem' };

const mapLayerTracker = trackEventFactory(MAP_LAYERS_CATEGORY);


const FeatureListItem = memo((props) => {
  const map = useContext(MapContext);
  const isMediumLayoutOrLarger = useMatchMedia(BREAKPOINTS.screenIsMediumLayoutOrLarger);

  const dispatch = useDispatch();
  const store = useStore();

  const setFeatureActiveStateByID = (map, id, enter = true) => {
    if (!enter) {
      return dispatch(
        setMapFeatureHighlightIDs([])
      );
    }

    const features = map.queryRenderedFeatures({
      filter: ['in', 'id', id],
      layers: [POLYGONS_LAYER_ID, LINES_LAYER_ID],
    });

    const featureIds = features.map((feature) => feature?.properties?.id).filter(Boolean);

    return dispatch(
      setMapFeatureHighlightIDs(featureIds)
    );
  };

  const iconForCategory = category => {
    if (category === 'geofence') return <GeofenceIcon style={ANALYZER_ICON_STYLE} />;
    if (category === 'proximity') return <ProximityIcon style={ANALYZER_ICON_STYLE} />;
    return null;
  };

  const onJumpButtonClick = () => {
    dispatch(
      showFeatures(props.id)
    );
    const state = store.getState();
    const leftPadding = (calcSidebarPaddingLeft({
      isMediumLayoutOrLarger,
      isNavigationMenuExpanded: state.view.sideBar.isNavigationMenuExpanded,
      otusTabWidth: selectOtusTabWidth(state),
      pathname: getWindowLocation().pathname,
    }) ?? 0) + 20;
    map.fitBounds(props.bounds, {
      duration: 0,
      maxZoom: 16,
      minZoom: 5,
      padding: { bottom: 20, left: clampMapPaddingLeft(leftPadding, 20), right: 20, top: 20 },
    });
    highlightClickedFeatureSymbol(map, SYMBOLS_LAYER_ID, props.id);
    setTimeout(() => {
      setFeatureActiveStateByID(map, props.id, true);

      const centerPoint = center(bboxPolygon(props.bounds), { properties: { id: props.id, name: props.name } });
      dispatch(
        showPopup('feature-symbol', {
          coordinates: centerPoint.geometry.coordinates,
          geometryType: props.geometry_type,
          properties: centerPoint.properties,
        })
      );
    }, 200);


    mapLayerTracker.track('Click Jump To Feature Location button',
      `Feature Type:${props.type_name}`);
  };

  const onMouseOverFeature = (enter) => {
    setFeatureActiveStateByID(map, props.id, (enter));
  };

  return <span className={styles.featureTitle} onMouseEnter={() => onMouseOverFeature(true)} onMouseLeave={() => onMouseOverFeature(false)}>
    {(props.analyzer_type && iconForCategory(props.analyzer_type))}

    <span className={styles.featureName}>
      <FeatureGeometryIcon geometryType={props.geometry_type} />

      {props.name}
    </span>

    <LocationJumpButton bypassLocationValidation={true} onClick={onJumpButtonClick} />
  </span>;

});

FeatureListItem.displayName = 'FeatureListItem';

export default FeatureListItem;

let animationFrame = null;
let t = 0;

const animate = (map, layer_id, feature_id) => {
  t += 0.1;
  const pulse = (Math.sin(t) + 1) / 2; // oscillates between 0–1

  const idExpr = ['==', ['get', 'id'], feature_id];

  map.setPaintProperty(layer_id, 'icon-opacity', [
    'case',
    idExpr, pulse, // animate this feature’s opacity
    1              // all others stay solid
  ]);

  animationFrame = requestAnimationFrame(() =>
    animate(map, layer_id, feature_id)
  );
};

const startHighlight = (map, layer_id, feature_id) => {
  if (!animationFrame) {
    animate(map, layer_id, feature_id);
  }
};

const stopHighlight = (map, layer_id) => {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }
  // reset opacity to normal
  map.setPaintProperty(layer_id, 'icon-opacity', 1);
};

const highlightClickedFeatureSymbol = (map, layer_id, feature_id) => {
  startHighlight(map, layer_id, feature_id);
  setTimeout(() => stopHighlight(map, layer_id), 1200); // flash for 1.2s
};
