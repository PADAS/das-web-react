import {
  BOUNCE_DELAY_MS,
  FIT_MAX_ZOOM,
  NAVIGATION_OUTCOMES,
  RECORD_LINK_ZOOM,
  TOOL_STATUSES,
} from '../../utils/constants';
import { fetchEvent } from '../../../ducks/events';
import {
  getCoordinatesForCollection,
  getCoordinatesForEvent,
  getEventIdsForCollection,
  getIsEventFullyLoaded,
} from '../../../utils/events';
import { getPreviewFeatureValue } from '../../../utils/feature-flags';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import { setBounceEventIDs } from '../../../ducks/map-ui';
import toolResult from '../../utils/toolResult';

// An incident collection has no location of its own, so it moves the map to
// its events.
const calcEventCoordinates = (event) => event.is_collection
  ? getCoordinatesForCollection(event)
  : getCoordinatesForEvent(event);

// Loaded first, so that one the user may not read changes nothing, and in
// full, so Event Overview shows it without fetching it again.
const loadEvent = async (context, id) => {
  const storedEvent = context.getState().data.eventStore[id];

  return getIsEventFullyLoaded(storedEvent) ? storedEvent : (await context.store.dispatch(fetchEvent(id))).data.data;
};

// As a link to the event would: unsaved edits ask the user before leaving,
// and a link's lnglat centres the map instead of the event's location.
const openEvent = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.EVENTS)) return context.refuse('events are turned off on this site');

  let event;
  try {
    event = await loadEvent(context, params.id);
  } catch (error) {
    return context.refuse(`event ${params.id} could not be loaded (${error?.response?.status ?? error?.message})`);
  }

  const navigationOutcome = await context.navigateTo(
    `/${TAB_KEYS.EVENTS}/${params.id}`,
    { shouldPromptIfBlocked: true }
  );

  if (navigationOutcome === NAVIGATION_OUTCOMES.PROMPTED) {
    return toolResult(
      'Asked the user whether to leave the open record, which has unsaved edits, '
        + `to open event ${params.id}; the map did not move.`
    );
  }

  if (navigationOutcome === NAVIGATION_OUTCOMES.REDIRECTED) {
    return toolResult(`Tried to open event ${params.id}, but its Event Overview did not open.`, TOOL_STATUSES.FAILED);
  }

  const timeSliderDate = context.getTimeSliderDate();
  const hiddenText = timeSliderDate && event.time && new Date(event.time) > new Date(timeSliderDate)
    ? ` The time slider is open at ${timeSliderDate}, so the map hides the event, reported after it.`
    : '';

  let text;
  const coordinates = params.lnglat ?? calcEventCoordinates(event);
  if (!context.getEnvironment().map) {
    context.warn('the map is not available, so it did not move');

    text = `Opened event ${params.id}; the map is not available, so it did not move.`;
  } else if (params.lnglat) {
    await context.moveCamera(() => context.flyTo(params.lnglat, RECORD_LINK_ZOOM));

    text = `Opened event ${params.id} and moved the map to ${params.lnglat[0]}, ${params.lnglat[1]}.`;
  } else if (coordinates?.length) {
    await context.moveCamera(() => Array.isArray(coordinates[0])
      ? context.jumpTo(coordinates, undefined, { maxZoom: FIT_MAX_ZOOM })
      : context.flyTo(coordinates));

    text = `Opened event ${params.id} and moved the map to it.`;
  } else {
    context.warn(`event ${params.id} has no location to move the map to`);

    text = `Opened event ${params.id}; it has no location to move the map to.`;
  }

  // Only the events layer drawn without vector tiles can bounce a marker.
  if (!getPreviewFeatureValue(context.getState(), PREVIEW_FEATURES.EVENTS_VECTOR_TILES)) {
    context.dispatch(setBounceEventIDs([]));
    await new Promise((resolve) => setTimeout(resolve, BOUNCE_DELAY_MS));
    context.dispatch(setBounceEventIDs(event.is_collection ? getEventIdsForCollection(event) ?? [] : [params.id]));
  }

  return toolResult(`${text}${hiddenText}`);
};

export default openEvent;
