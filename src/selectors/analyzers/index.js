import { createSelector } from 'reselect';

const selectAnalyzerFeatures = (state) => state.data.analyzerFeatures;
const selectAnalyzersStatus = (state) => state.data.analyzersStatus;

// The analyzers are persisted, so those of a previous session show while this
// one loads them again.
export const selectIsAnalyzerListLoading = createSelector(
  [selectAnalyzerFeatures, selectAnalyzersStatus],
  (analyzerFeatures, analyzersStatus) => !analyzersStatus.isLoaded && !analyzerFeatures.data.length
);
