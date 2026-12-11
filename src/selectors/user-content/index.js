import { createSelector, weakMapMemoize } from 'reselect';
import { shallowEqual } from 'react-redux';

const selectUserContent = (state) => state.data.userContent;

export const selectUploadStatesByIds = createSelector(
  [selectUserContent, (_, uploadIds) => uploadIds],
  (userContent, uploadIds) => Object.fromEntries(
    uploadIds.filter((uploadId) => uploadId in userContent).map((uploadId) => [uploadId, userContent[uploadId]])
  ),
  { memoize: weakMapMemoize }
);

// Progress changes on every chunk, and most views need only the statuses.
export const selectUploadStatusesByIds = createSelector(
  [selectUploadStatesByIds],
  (uploadStates) => Object.fromEntries(
    Object.entries(uploadStates).map(([uploadId, uploadState]) => [uploadId, uploadState.status])
  ),
  { memoize: weakMapMemoize, memoizeOptions: { resultEqualityCheck: shallowEqual } }
);
