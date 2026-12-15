import { createSelector } from 'reselect';

const selectSeenFeatureTips = (state) => state.view.userPreferences.seenFeatureTips;

export const selectIsFeatureTipSeen = createSelector(
  [selectSeenFeatureTips, (_, featureTipKey) => featureTipKey],
  (seenFeatureTips, featureTipKey) => !!seenFeatureTips?.[featureTipKey]
);
