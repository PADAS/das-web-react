import { bbox } from '@turf/turf';

import getIDsHiddenAfterReload from '../../utils/getIDsHiddenAfterReload';
import { showAnalyzersForSession } from '../../../ducks/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const showAnalyzer = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.ANALYZERS)) return context.refuse('analyzers are turned off on this site');

  const analyzer = context.getState().data.analyzerFeatures.data
    .find((analyzerFeature) => analyzerFeature.id === params.id);
  if (!analyzer) return context.refuse(`analyzer ${params.id} is not active`);

  const reloadText = getIDsHiddenAfterReload(context.getState(), 'hiddenAnalyzerIDs').includes(params.id)
    ? ' until the page reloads'
    : '';
  context.dispatch(showAnalyzersForSession(params.id));

  if (!analyzer.geojson?.features?.length) {
    return toolResult(`Showed analyzer ${params.id}${reloadText}; it has no outline to fit the map to.`);
  }

  await context.moveCamera(() => context.fitBounds(bbox(analyzer.geojson)));

  return toolResult(`Showed analyzer ${params.id}${reloadText} and fitted the map to it.`);
};

export default showAnalyzer;
