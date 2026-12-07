import { createSelector } from 'reselect';

import { SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS } from '../../constants';
import { clampAtlasTabWidth } from '../../utils/atlas';

const selectAtlasUnreadThreadIds = (state) => state.view.atlasUnreadThreads.threadIds;

// Not memoized: the clamp depends on the viewport, which the store knows nothing about.
export const selectAtlasTabWidth = (state) =>
  clampAtlasTabWidth(state.view.userPreferences.atlasTabWidth ?? SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS);

export const selectAtlasUnreadThreadCount = createSelector(
  [selectAtlasUnreadThreadIds],
  (atlasUnreadThreadIds) => atlasUnreadThreadIds.length,
);
