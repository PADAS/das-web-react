import { createSelector } from 'reselect';

const selectFeatureStore = (state) => state.data.featureStore;

export const selectStoredFeature = createSelector(
  [selectFeatureStore, (_, featureId) => featureId],
  (featureStore, featureId) => featureStore[featureId]
);
