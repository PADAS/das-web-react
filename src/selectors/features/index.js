import { createSelector } from 'reselect';

const selectFeatureSets = (state) => state.data.featureSets;
const selectFeatureSetsStatus = (state) => state.data.featureSetsStatus;
const selectFeatureStore = (state) => state.data.featureStore;

// The featuresets are persisted, so those of a previous session show while
// this one loads them again.
export const selectIsFeatureSetListLoading = createSelector(
  [selectFeatureSets, selectFeatureSetsStatus],
  (featureSets, featureSetsStatus) => !featureSetsStatus.isLoaded && !featureSets.data.length
);

export const selectStoredFeature = createSelector(
  [selectFeatureStore, (_, featureId) => featureId],
  (featureStore, featureId) => featureStore[featureId]
);
