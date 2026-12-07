import { createSelector } from 'reselect';

import { USER_VALUE_MAP } from '../../ducks/map-layer-filter';

const selectMapLayerFilter = (state) => state.data.mapLayerFilter;

// What a reload restores, without the changes made for the session.
export const selectUserHiddenSubjectIDs = createSelector(
  [selectMapLayerFilter],
  (mapLayerFilter) => USER_VALUE_MAP.hiddenSubjectIDs(mapLayerFilter),
);
