import { bboxPolygon, center } from '@turf/turf';
import isEqual from 'react-fast-compare';

import getIDsHiddenAfterReload from '../../utils/getIDsHiddenAfterReload';
import { openMapFeatureType } from '../../../ducks/map-ui';
import { setMapFeatureHighlightIDs } from '../../../ducks/mapFeatureHighlight';
import { showFeaturesForSession } from '../../../ducks/map-layer-filter';
import { showPopup } from '../../../ducks/popup';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

// Outlasts the call on purpose, and leaves a highlight set since alone.
const clearHighlightWhenPopupCloses = (store, id) => {
  const popupId = store.getState().view.popup?.id;
  const unsubscribe = store.subscribe(() => {
    const state = store.getState();

    if (state.view.popup?.id !== popupId) {
      unsubscribe();

      if (isEqual(state.view.mapFeatureHighlightIDs, [id])) store.dispatch(setMapFeatureHighlightIDs([]));
    }
  });
};

const showFeature = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES)) {
    return context.refuse('spatial features are turned off on this site');
  }

  const featureType = context.getState().data.featureSets.data
    .flatMap((featureSet) => featureSet.types ?? [])
    .find((type) => (type.feature_summaries ?? []).some((summary) => summary.id === params.id));
  const summary = featureType?.feature_summaries.find((featureSummary) => featureSummary.id === params.id);
  if (!summary) return context.refuse(`feature ${params.id} is not listed in Map Layers`);

  const reloadText = getIDsHiddenAfterReload(context.getState(), 'hiddenFeatureIDs').includes(params.id)
    ? ' until the page reloads'
    : '';
  context.dispatch(showFeaturesForSession(params.id));
  context.dispatch(openMapFeatureType(featureType.name));

  if (!summary.bounds) {
    context.warn(`feature ${params.id} is shown, but its extent is unknown`);

    return toolResult(
      `Showed feature ${params.id}${reloadText}; its extent is unknown, so the map did not move.`
    );
  }

  const moved = context.moveCamera(() => context.fitBounds(summary.bounds));
  const centerPoint = center(bboxPolygon(summary.bounds), { properties: { id: params.id, name: summary.name } });
  context.dispatch(setMapFeatureHighlightIDs([params.id]));
  context.dispatch(showPopup('feature-symbol', { ...centerPoint, coordinates: centerPoint.geometry.coordinates }));
  clearHighlightWhenPopupCloses(context.store, params.id);
  await moved;

  return toolResult(`Showed feature ${params.id}${reloadText}, fitted the map to it and opened its popup.`);
};

export default showFeature;
