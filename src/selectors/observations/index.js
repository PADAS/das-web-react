import { createSelector } from 'reselect';

const selectSourceProviders = (state) => state.data.sourceProviders;

export const selectSourceProviderNamesByKey = createSelector(
  [selectSourceProviders],
  (sourceProviders) => sourceProviders && new Map(sourceProviders.map(
    (sourceProvider) => [sourceProvider.provider_key, sourceProvider.display_name]
  ))
);
