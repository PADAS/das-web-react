import uniq from 'lodash/uniq';

import { calcTrackFetchDateRange, isTrackFetchNeeded } from '../../../utils/tracks';
import { fetchPatrol, updatePatrolTrackState } from '../../../ducks/patrols';
import { actualStartTimeForPatrol, getBoundsForPatrol, patrolStateAllowsTrackDisplay } from '../../../utils/patrols';
import { NAVIGATION_OUTCOMES, RECORD_LINK_ZOOM, TOOL_STATUSES, TRACK_LOAD_TIMEOUT_MS } from '../../utils/constants';
import { selectPatrolsWithTracksTrackedSubjectRequests, selectPatrolTrackData } from '../../../selectors/patrols';
import { SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import toolResult from '../../utils/toolResult';
import waitUntil from '../../utils/waitUntil';

// Each of the subjects the pinned patrols tracked has the track the map
// fetches for its legs.
const arePatrolTracksLoaded = (state) => selectPatrolsWithTracksTrackedSubjectRequests(state).every(
  (request) => !isTrackFetchNeeded(
    state,
    request.subjectId,
    calcTrackFetchDateRange(state, { since: request.since, until: request.until })
  )
);

const describeTrackHiddenByTimeSlider = (context, id) => {
  const timeSliderDate = context.getTimeSliderDate();
  const startTime = actualStartTimeForPatrol(context.getState().data.patrolStore[id]);

  return timeSliderDate && startTime && new Date(startTime) > new Date(timeSliderDate)
    ? ` The time slider is open at ${timeSliderDate}, so the map does not draw its track, which began after it.`
    : '';
};

// As a link to the patrol would: unsaved edits ask the user before leaving.
const openPatrol = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT) || !context.getEnvironment().canReadPatrols) {
    return context.refuse('patrols are turned off on this site, or this user may not read them');
  }

  try {
    await context.store.dispatch(fetchPatrol(params.id));
  } catch (error) {
    return context.refuse(`patrol ${params.id} could not be loaded (${error?.response?.status ?? error?.message})`);
  }

  const navigationOutcome = await context.navigateTo(
    `/${TAB_KEYS.PATROLS}/${params.id}`,
    { navigationData: { fetchedPatrolId: params.id }, shouldPromptIfBlocked: true }
  );

  if (navigationOutcome === NAVIGATION_OUTCOMES.PROMPTED) {
    return toolResult(
      'Asked the user whether to leave the open record, which has unsaved edits, '
        + `to open patrol ${params.id}; the map did not move.`
    );
  }

  if (navigationOutcome === NAVIGATION_OUTCOMES.REDIRECTED) {
    return toolResult(`Tried to open patrol ${params.id}, but its Patrol Overview did not open.`, TOOL_STATUSES.FAILED);
  }

  const hiddenText = describeTrackHiddenByTimeSlider(context, params.id);
  const patrolTrackState = context.getState().view.patrolTrackState;
  context.dispatch(updatePatrolTrackState({
    pinned: uniq([params.id, ...patrolTrackState.pinned]),
    visible: patrolTrackState.visible.filter((patrolId) => patrolId !== params.id),
  }));

  const hasTrack = patrolStateAllowsTrackDisplay(context.getState().data.patrolStore[params.id]);
  const pinnedText = hasTrack ? 'pinned its track' : 'pinned its track, which shows once it begins';

  if (!context.getEnvironment().map) {
    context.warn('the map is not available, so it did not move');

    return toolResult(
      `Opened patrol ${params.id} and ${pinnedText}; the map is not available, so it did not move.${hiddenText}`
    );
  }

  if (params.lnglat) {
    await context.moveCamera(() => context.flyTo(params.lnglat, RECORD_LINK_ZOOM));

    return toolResult(
      `Opened patrol ${params.id}, ${pinnedText}, and moved the map to ${params.lnglat[0]}, ${params.lnglat[1]}.`
        + hiddenText
    );
  }

  if (hasTrack) {
    await waitUntil(() => arePatrolTracksLoaded(context.getState()), TRACK_LOAD_TIMEOUT_MS, context.store);
  }

  const patrol = context.getState().data.patrolStore[params.id];
  const bounds = getBoundsForPatrol(patrol, selectPatrolTrackData(context.getState(), patrol));
  if (!bounds) {
    context.warn(`patrol ${params.id} has no positions to fit the map to`);

    return toolResult(
      `Opened patrol ${params.id} and ${pinnedText}; it has no positions to fit the map to.${hiddenText}`
    );
  }

  await context.moveCamera(() => context.fitBounds(bounds));

  return toolResult(`Opened patrol ${params.id}, ${pinnedText}, and fitted the map to it.${hiddenText}`);
};

export default openPatrol;
