import { getKeyIsRestorable } from '../../../reducers/storage-config';
import { MAP_LAYER_FILTER_STORAGE_KEY } from '../../../ducks/map-layer-filter';
import { selectUserHiddenIDs } from '../../../selectors/map-layer-filter';

const EMPTY_IDS = [];

// Map layers come back on reload only for a user who chose to restore them.
const getIDsHiddenAfterReload = (state, hiddenIDsKey) => getKeyIsRestorable(MAP_LAYER_FILTER_STORAGE_KEY)
  ? selectUserHiddenIDs(state, hiddenIDsKey)
  : EMPTY_IDS;

export default getIDsHiddenAfterReload;
