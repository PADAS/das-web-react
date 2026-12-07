import { getKeyIsRestorable } from '../../../reducers/storage-config';
import { MAP_LAYER_FILTER_STORAGE_KEY } from '../../../ducks/map-layer-filter';
import { selectUserHiddenSubjectIDs } from '../../../selectors/map-layer-filter';

const EMPTY_SUBJECT_IDS = [];

// Map layers come back on reload only for a user who chose to restore them.
const getSubjectIDsHiddenAfterReload = (state) => getKeyIsRestorable(MAP_LAYER_FILTER_STORAGE_KEY)
  ? selectUserHiddenSubjectIDs(state)
  : EMPTY_SUBJECT_IDS;

export default getSubjectIDsHiddenAfterReload;
