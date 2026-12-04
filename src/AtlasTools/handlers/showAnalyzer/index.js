import { bbox } from '@turf/turf';

import { showAnalyzers } from '../../../ducks/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const showAnalyzer = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.ANALYZERS)) return context.refuse('analyzers are turned off on this site');

  const analyzer = context.getState().data.analyzerFeatures.data
    .find((analyzerFeature) => analyzerFeature.id === params.id);
  if (!analyzer) return context.refuse(`analyzer ${params.id} is not active`);

  const closedText = context.closeTimeSlider();
  context.dispatch(showAnalyzers(params.id));

  if (!analyzer.geojson?.features?.length) {
    return toolResult(`Showed analyzer ${params.id}; it has no outline to fit the map to.${closedText}`);
  }

  await context.moveCamera(() => context.fitBounds(bbox(analyzer.geojson)));

  return toolResult(`Showed analyzer ${params.id} and fitted the map to it.${closedText}`);
};

export default showAnalyzer;
