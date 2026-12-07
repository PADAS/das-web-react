import { getKeyIsRestorable } from '../../../reducers/storage-config';
import {
  INITIAL_FILTER_STATE,
  MAP_LAYER_FILTER_STORAGE_KEY,
  setMapLayersFilterTextForSession,
} from '../../../ducks/map-layer-filter';
import { NAVIGATION_OUTCOMES, TOOL_STATUSES } from '../../utils/constants';
import { selectUserMapLayersFilterText } from '../../../selectors/map-layer-filter';
import { SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const FLAGS_BY_MAP_LAYERS_TAB = {
  analyzers: SYSTEM_CONFIG_FLAGS.ANALYZERS,
  features: SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES,
  subjects: SYSTEM_CONFIG_FLAGS.SUBJECTS,
};

const searchMapLayers = async (params, context) => {
  const isMapLayersTabShown = [...Object.values(FLAGS_BY_MAP_LAYERS_TAB), SYSTEM_CONFIG_FLAGS.EVENTS]
    .some((flag) => context.isFlagOn(flag));
  if (!isMapLayersTabShown) return context.refuse('Map Layers is turned off on this site');

  if (params.tab && !context.isFlagOn(FLAGS_BY_MAP_LAYERS_TAB[params.tab])) {
    return context.refuse(`the ${params.tab} tab of Map Layers is turned off on this site`);
  }

  // Map layers come back on reload only for a user who chose to restore them.
  const textAfterReload = getKeyIsRestorable(MAP_LAYER_FILTER_STORAGE_KEY)
    ? selectUserMapLayersFilterText(context.getState())
    : INITIAL_FILTER_STATE.text;
  context.dispatch(setMapLayersFilterTextForSession(params.text));

  const searchedText = `Searched Map Layers for "${params.text}"`
    + `${params.text === textAfterReload ? '' : ' until the page reloads'}`;
  if (!params.tab) return toolResult(`${searchedText}.`);

  const navigationOutcome = await context.navigateTo(
    `/${TAB_KEYS.LAYERS}`,
    { navigationData: { mapLayersTab: params.tab } }
  );
  if (navigationOutcome === NAVIGATION_OUTCOMES.OPENED) {
    return toolResult(`${searchedText}, and opened its ${params.tab} tab.`);
  }

  if (navigationOutcome === NAVIGATION_OUTCOMES.BLOCKED) {
    return toolResult(`${searchedText}, but did not open its ${params.tab} tab, as the open record has unsaved edits.`);
  }

  return toolResult(`${searchedText}, but its ${params.tab} tab did not open.`, TOOL_STATUSES.FAILED);
};

export default searchMapLayers;
