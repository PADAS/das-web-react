import { createSelector } from 'reselect';

import { USER_VALUE_MAP } from '../../ducks/map-layer-filter';

const selectMapLayerFilter = (state) => state.data.mapLayerFilter;

// These give what is stored, without the changes made for the session.
export const selectUserMapLayersFilterText = createSelector(
  [selectMapLayerFilter],
  (mapLayerFilter) => USER_VALUE_MAP.text(mapLayerFilter),
);

export const selectUserHiddenIDs = createSelector(
  [selectMapLayerFilter, (_, hiddenIDsKey) => hiddenIDsKey],
  (mapLayerFilter, hiddenIDsKey) => USER_VALUE_MAP[hiddenIDsKey](mapLayerFilter),
);
