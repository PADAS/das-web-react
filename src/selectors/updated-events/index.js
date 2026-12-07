import { createSelector } from 'reselect';

const selectUpdatedEventIds = (state) => state.view.updatedEvents.eventIds;

export const selectUpdatedEventCount = createSelector(
  [selectUpdatedEventIds],
  (updatedEventIds) => updatedEventIds.length,
);
