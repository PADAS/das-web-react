import axios, { CancelToken, isCancel } from 'axios';
import omit from 'lodash/omit';
import union from 'lodash/union';
import without from 'lodash/without';
import xor from 'lodash/xor';

import { addNormalizingPropertiesToEventDataFromAPI, eventBelongsToCollection,
  validateReportAgainstCurrentEventFilter } from '../utils/events';
import { addRealtimeOverlayEvent, removeRealtimeOverlayEvent } from './events-realtime-overlay';
import {
  API_URL,
  API_V2_URL,
  PREVIEW_FEATURES,
  REALTIME_OVERLAY_WINDOW_MS,
  SORT_DIRECTION,
  TAB_KEYS,
} from '../constants';
import { fetchPatrol, LINK_TARGETS_PAGE_SIZE, PATROLS_API_URL } from './patrols';
import { generateErrorMessageForRequest } from '../utils/request';
import { getBboxParamsFromMap, objectToParamString } from '../utils/query';
import { getPreviewFeatureValue } from '../utils/feature-flags';
import globallyResettableReducer from '../reducers/global-resettable';
import { selectIsGeoPermissionRestricted } from '../selectors/user';

import { calcEventFilterForRequest } from '../utils/event-filter';
import { calcLocationParamStringForUserLocationCoords } from '../utils/location';
import parallelPaginatedQuery from '../utils/parallelPaginatedRequest';
import { getCurrentIdFromURL, getCurrentTabFromURL } from '../utils/navigation';

export const EVENTS_API_URL = `${API_URL}activity/events`;
export const EVENT_API_URL = `${API_URL}activity/event/`;

export const EVENT_RELATIONSHIPS_API_URL = (incidentId) => `${EVENT_API_URL}${incidentId}/relationships/`;
export const INCIDENT_EVENT_API_URL = (incidentId, eventId) =>
  `${EVENT_API_URL}${incidentId}/relationship/contains/${eventId}/`;
export const PATROL_EVENT_API_URL = (patrolId, eventId) => `${PATROLS_API_URL}${patrolId}/events/${eventId}/`;

export const SUBJECT_REPORTED_EVENTS_PAGE_SIZE = 25;

export const COMMUNITY_EVENTS_API_URL = (communityValue) =>
  `${API_V2_URL}community/${communityValue}/activity/events/`;
export const COMMUNITY_EVENT_NOTES_URL = (communityValue, eventId) =>
  `${API_V2_URL}community/${communityValue}/activity/events/${eventId}/notes/`;
export const COMMUNITY_EVENT_FILES_URL = (communityValue, eventId) =>
  `${API_V2_URL}community/${communityValue}/activity/events/${eventId}/files/`;

// actions
export const ADD_EVENT_TO_FEEDS = 'EVENTS.ADD_EVENT_TO_FEEDS';

const CLEAR_EVENT_DATA = 'CLEAR_EVENT_DATA';

const CREATE_EVENT_START = 'CREATE_EVENT_START';
const CREATE_EVENT_SUCCESS = 'CREATE_EVENT_SUCCESS';
const CREATE_EVENT_ERROR = 'CREATE_EVENT_ERROR';

const EVENTS_COUNT_INCREMENT = 'EVENTS_COUNT_INCREMENT';

const SET_EVENT_STATE_START = 'SET_EVENT_STATE_START';
const SET_EVENT_STATE_SUCCESS = 'SET_EVENT_STATE_SUCCESS';
const SET_EVENT_STATE_ERROR = 'SET_EVENT_STATE_ERROR';

export const UPDATE_EVENT_START = 'UPDATE_EVENT_START';
const UPDATE_EVENT_SUCCESS = 'UPDATE_EVENT_SUCCESS';
const UPDATE_EVENT_ERROR = 'UPDATE_EVENT_ERROR';
export const REMOVE_EVENT_BY_ID = 'REMOVE_EVENT_BY_ID';

const UPLOAD_EVENT_FILES_START = 'UPLOAD_EVENT_FILES_START';
const UPLOAD_EVENT_FILES_SUCCESS = 'UPLOAD_EVENT_FILES_SUCCESS';
const UPLOAD_EVENT_FILES_ERROR = 'UPLOAD_EVENT_FILES_ERROR';

const ADD_EVENT_NOTE_START = 'ADD_EVENT_NOTE_START';
const ADD_EVENT_NOTE_SUCCESS = 'ADD_EVENT_NOTE_SUCCESS';
const ADD_EVENT_NOTE_ERROR = 'ADD_EVENT_NOTE_ERROR';

export const EVENT_FEED_NAME = 'EVENT_FEED';

export const FEED_FETCH_START = 'FEED_FETCH_START';
export const FEED_FETCH_SUCCESS = 'FEED_FETCH_SUCCESS';
export const FEED_FETCH_NEXT_PAGE_SUCCESS = 'FEED_FETCH_NEXT_PAGE_SUCCESS';
export const FEED_FETCH_ERROR = 'FEED_FETCH_ERROR';

const FETCH_MAP_EVENTS_START = 'FETCH_MAP_EVENTS_START';
const FETCH_MAP_EVENTS_COMPLETE = 'FETCH_MAP_EVENTS_COMPLETE';
const FETCH_MAP_EVENTS_ERROR = 'FETCH_MAP_EVENTS_ERROR';
const FETCH_MAP_EVENTS_PAGE_SUCCESS = 'FETCH_MAP_EVENTS_PAGE_SUCCESS';

const NEW_EVENT_TYPE = 'new_event';
export const SOCKET_EVENT_DATA = 'SOCKET_EVENT_DATA';
export const UPDATE_EVENT_PATROL_LINKS = 'EVENTS.UPDATE_EVENT_PATROL_LINKS';
export const UPDATE_EVENT_STORE = 'UPDATE_EVENT_STORE';

const shouldAppendLocationToRequest = (state) => selectIsGeoPermissionRestricted(state)
  && !!state.view.userLocation?.coords;

const excludeOpenEventIfAlreadyInEventStore = (events, eventStore) => {
  const currentTab = getCurrentTabFromURL(window.location.pathname);
  const openEventId = getCurrentIdFromURL(window.location.pathname);
  if (currentTab === TAB_KEYS.EVENTS && openEventId && eventStore[openEventId]) {
    return events.filter((event) => event.id !== openEventId);
  }
  return events;
};

export const socketEventData = (payload) => (dispatch, getState) => {
  const { count, event_id, event_data, matches_current_filter, type } = payload;

  if (!matches_current_filter) {
    dispatch({
      type: REMOVE_EVENT_BY_ID,
      payload: event_id,
    });
  } else {
    dispatch({
      type: SOCKET_EVENT_DATA,
      payload: {
        count,
        event_data
      },
    });
  }

  if (validateReportAgainstCurrentEventFilter(event_data) && type === NEW_EVENT_TYPE) {
    dispatch({
      type: EVENTS_COUNT_INCREMENT
    });
  }

  dispatch({
    type: UPDATE_EVENT_STORE,
    payload: [event_data],
  });

  const eventVectorTilesEnabled = getPreviewFeatureValue(getState(), PREVIEW_FEATURES.EVENTS_VECTOR_TILES);
  if (eventVectorTilesEnabled) {
    // Add or remove the event from the events realtime overlay depending on
    // whether it matches the current filter since the tile won't be updated
    // yet.
    dispatch(matches_current_filter ? addRealtimeOverlayEvent(event_id) : removeRealtimeOverlayEvent(event_id));
  }
};

// The server pushes link changes as patrol updates only, never as event ones.
export const socketUpdatePatrolEventLinks = ({ patrol_data }) => (dispatch, getState) => {
  dispatch({
    payload: {
      patrol: patrol_data,
      // Pushes leave out the geographic-only events a location lets reads add.
      shouldUnlinkUnlistedEvents: !shouldAppendLocationToRequest(getState()),
    },
    type: UPDATE_EVENT_PATROL_LINKS,
  });
};


// higher-order action creators
const fetchNamedFeedActionCreator = (name) => {
  let cancelToken = CancelToken.source();
  let nextPageCancelToken = CancelToken.source();

  const fetchFn = (config, paramString) => (dispatch, getState) => {
    const state = getState();

    cancelToken.cancel();
    cancelToken = CancelToken.source();
    // A page of the feed being replaced must not land in the new one.
    nextPageCancelToken.cancel();

    dispatch({
      name,
      type: FEED_FETCH_START,
    });

    if (shouldAppendLocationToRequest(state)) {
      paramString = paramString + `&location=${calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords)}`;
    }


    return axios.get(`${EVENTS_API_URL}?${paramString}`, {
      ...config,
      cancelToken: cancelToken.token,
    })
      .then((response) => {
        if (typeof response !== 'undefined') { /* response === undefined for canceled requests. it's not an error, but it's a no-op for state management */
          dispatch(updateEventStore(...excludeOpenEventIfAlreadyInEventStore(response.data.data.results, getState().data.eventStore)));

          dispatch({
            name,
            type: FEED_FETCH_SUCCESS,
            payload: { ...response.data.data, isExcludingContained: paramString.includes('exclude_contained=true') },
          });
        }
        return response;
      })
      .catch((error) => {
        dispatch({
          name,
          type: FEED_FETCH_ERROR,
          payload: error,
        });
        return Promise.reject(error);
      });
  };

  // A failed page leaves the feed's error alone: the rows loaded so far stay,
  // and the page can be asked for again.
  const fetchNextPageFn = (url) => (dispatch, getState) => {
    nextPageCancelToken.cancel();
    nextPageCancelToken = CancelToken.source();

    return axios.get(url, { cancelToken: nextPageCancelToken.token })
      .then((response) => {
        const eventStore = getState().data.eventStore;
        dispatch(updateEventStore(...excludeOpenEventIfAlreadyInEventStore(response.data.data.results, eventStore)));
        dispatch({
          name,
          type: FEED_FETCH_NEXT_PAGE_SUCCESS,
          payload: { ...response.data.data, url },
        });
        return response;
      })
      .catch((error) => {
        if (!isCancel(error)) {
          console.warn('Failed to fetch the next page of the event feed', error);
        }
        return Promise.reject(error);
      });
  };

  return [fetchFn, fetchNextPageFn, cancelToken];
};



// action creators
export const clearEventData = () => ({
  type: CLEAR_EVENT_DATA,
});

export const createEvent = (event, communityInputValue = null) => (dispatch, getState) => {
  const params = {};
  const state = getState();

  if (shouldAppendLocationToRequest(state)) {
    params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
  }

  dispatch({
    type: CREATE_EVENT_START,
    payload: event,
  });

  const url = communityInputValue ? COMMUNITY_EVENTS_API_URL(communityInputValue) : EVENTS_API_URL;
  return axios.post(url, event, { params, ...(communityInputValue ? { skipAuth: true } : {}) })
    .then((response) => {
      dispatch({
        type: CREATE_EVENT_SUCCESS,
        payload: response.data.data,
      });
      dispatch(updateEventStore(response.data.data));
      return response;
    })
    .catch((error) => {
      dispatch({
        type: CREATE_EVENT_ERROR,
        payload: error,
      });
      return Promise.reject(error);
    });
};

export const addNoteToEvent = (event_id, note, communityInputValue = null) => (dispatch, getState) => {
  const params = {};
  const state = getState();

  if (shouldAppendLocationToRequest(state)) {
    params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
  }

  dispatch({
    type: ADD_EVENT_NOTE_START,
    payload: note,
  });
  const notesUrl = communityInputValue
    ? COMMUNITY_EVENT_NOTES_URL(communityInputValue, event_id)
    : `${EVENT_API_URL}${event_id}/notes/`;
  return axios.post(notesUrl, note, { params, ...(communityInputValue ? { skipAuth: true } : {}) })
    .then((response) => {
      dispatch({
        type: ADD_EVENT_NOTE_SUCCESS,
        payload: response.data.data,
      });
      return response;
    })
    .catch((error) => {
      dispatch({
        type: ADD_EVENT_NOTE_ERROR,
        payload: error,
      });
      return Promise.reject(error);
    });
};

const calcLocationParams = (state) => shouldAppendLocationToRequest(state)
  ? { location: calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords) }
  : {};

// The link change already holds, so a refresh that fails is only logged.
const refreshLinkedRecords = async (refreshes) => {
  const results = await Promise.allSettled(refreshes);

  results
    .filter((result) => result.status === 'rejected')
    .forEach((result) => console.warn('Error refreshing a record after a link change', result.reason));

  return results.map((result) => result.value);
};

export const addEventToIncident = (eventId, incidentId) => async (dispatch, getState) => {
  try {
    await axios.post(
      EVENT_RELATIONSHIPS_API_URL(incidentId),
      { to_event_id: eventId, type: 'contains' },
      { params: calcLocationParams(getState()) }
    );
  } catch (error) {
    console.warn('Error adding an event to an incident', error);

    throw error;
  }

  const [, incidentResponse] = await refreshLinkedRecords([
    dispatch(fetchEvent(eventId)),
    dispatch(fetchEvent(incidentId)),
  ]);

  return incidentResponse;
};

// Without a leg, the server picks the one for the event's time.
export const addEventToPatrol = (eventId, patrolId, patrolSegmentId = null) => async (dispatch, getState) => {
  try {
    await axios.post(
      PATROL_EVENT_API_URL(patrolId, eventId),
      patrolSegmentId ? { patrol_segment: patrolSegmentId } : null,
      { params: calcLocationParams(getState()) }
    );
  } catch (error) {
    console.warn('Error adding an event to a patrol', error);

    throw error;
  }

  await refreshLinkedRecords([
    dispatch(fetchEvent(eventId)),
    ...(getState().data.patrolStore[patrolId] ? [dispatch(fetchPatrol(patrolId))] : []),
  ]);
};

export const removeEventFromIncident = (eventId, incidentId) => async (dispatch, getState) => {
  try {
    await axios.delete(INCIDENT_EVENT_API_URL(incidentId, eventId), { params: calcLocationParams(getState()) });
  } catch (error) {
    console.warn('Error removing an event from an incident', error);

    throw error;
  }

  const [eventResponse] = await refreshLinkedRecords([
    dispatch(fetchEvent(eventId)),
    dispatch(fetchEvent(incidentId)),
  ]);

  // The feed left the event out while the incident held it, and no socket push
  // says that it left.
  if (eventResponse && validateReportAgainstCurrentEventFilter(eventResponse.data.data)) {
    dispatch({ payload: eventId, type: ADD_EVENT_TO_FEEDS });
  }

  return getState().data.eventStore[incidentId] ?? null;
};

export const removeEventFromPatrol = (eventId, patrolId) => async (dispatch, getState) => {
  try {
    await axios.delete(PATROL_EVENT_API_URL(patrolId, eventId), { params: calcLocationParams(getState()) });
  } catch (error) {
    console.warn('Error removing an event from a patrol', error);

    throw error;
  }

  // Fetched even when no screen holds it, as callers name the patrol it left.
  await refreshLinkedRecords([dispatch(fetchEvent(eventId)), dispatch(fetchPatrol(patrolId))]);

  return getState().data.patrolStore[patrolId] ?? null;
};

export const fetchIncidentLinkTargets = (searchText, { nextPageUrl = null, signal } = {}) => async (_, getState) => {
  try {
    const response = nextPageUrl
      ? await axios.get(nextPageUrl, { signal })
      : await axios.get(EVENTS_API_URL, {
        params: {
          ...calcLocationParams(getState()),
          ...(searchText && { filter: JSON.stringify({ text: searchText }) }),
          include_details: false,
          include_files: false,
          include_notes: false,
          // The list leaves out what an incident contains unless asked.
          include_related_events: true,
          include_updates: false,
          is_collection: true,
          page_size: LINK_TARGETS_PAGE_SIZE,
          sort_by: '-updated_at',
        },
        signal,
      });

    return response.data.data;
  } catch (error) {
    if (!isCancel(error)) {
      console.warn('Error fetching the incidents an event can be added to', error);
    }

    throw error;
  }
};

export const fetchSubjectReportedEvents = (
  subjectId,
  { nextPageUrl = null, searchText = '', signal, sortDirection } = {}
) => async (_, getState) => {
  try {
    const response = nextPageUrl
      ? await axios.get(nextPageUrl, { signal })
      : await axios.get(EVENTS_API_URL, {
        params: {
          ...calcLocationParams(getState()),
          filter: JSON.stringify({ reported_by: [subjectId], ...(searchText && { text: searchText }) }),
          include_details: false,
          include_files: false,
          include_notes: false,
          include_updates: false,
          page_size: SUBJECT_REPORTED_EVENTS_PAGE_SIZE,
          sort_by: sortDirection === SORT_DIRECTION.up ? 'event_time' : '-event_time',
        },
        signal,
      });

    return response.data.data;
  } catch (error) {
    if (!isCancel(error)) {
      console.warn('Error fetching the events a subject reported', error);
    }

    throw error;
  }
};

export const fetchEvent = (event_id, parameters = {}) =>
  (dispatch, getState) => {
    const state = getState();
    const params = { ...parameters };

    if (shouldAppendLocationToRequest(state)) {
      params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
    }

    return axios.get(`${EVENT_API_URL}${event_id}`, {
      params,
    })
      .then((response) => {
        dispatch(updateEventStore(response.data.data));
        return response;
      });
  };

// Community reports are always new (no id), so the save pipeline (generateSaveActionsForReportLikeObject)
// routes them to createEvent, never here — and there is no community event-update endpoint. The
// communityInputValue arg is accepted only for save-action signature parity and is intentionally unused.
export const updateEvent = (event, _communityInputValue = null) => (dispatch, getState) => {
  const params = {};
  const state = getState();

  if (shouldAppendLocationToRequest(state)) {
    params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
  }

  dispatch({
    type: UPDATE_EVENT_START,
    payload: event,
  });

  let eventResults;
  let resp;

  return axios.patch(`${EVENT_API_URL}${event.id}`, event, { params })
    .then((response) => {
      eventResults = response.data.data;
      resp = response;
      return Promise.resolve(validateReportAgainstCurrentEventFilter(eventResults));
    })
    .then((matchesEventFilter) => {
      if (!matchesEventFilter) {
        dispatch({
          type: REMOVE_EVENT_BY_ID,
          payload: event.id,
        });
      } else {
        dispatch({
          type: UPDATE_EVENT_SUCCESS,
          payload: eventResults,
        });
      }
      dispatch(updateEventStore(eventResults));
      return resp;
    })
    .catch((error) => {
      dispatch({
        type: UPDATE_EVENT_ERROR,
        payload: error,
      });
      return Promise.reject(error);
    });
};

export const setEventState = (id, state) => (dispatch, getState) => {
  const params = {};
  const store = getState();

  if (shouldAppendLocationToRequest(store)) {
    params.location = calcLocationParamStringForUserLocationCoords(store.view.userLocation.coords);
  }

  dispatch({
    type: SET_EVENT_STATE_START,
  });

  return axios.patch(`${EVENT_API_URL}${id}/state`, {
    state,
  }, { params })
    .then((response) => {
      dispatch({
        type: SET_EVENT_STATE_SUCCESS,
        payload: response.data.data,
      });
      // dispatch(updateEventStore(response.data.data));
      return response;
    })
    .catch((error) => {
      dispatch({
        type: SET_EVENT_STATE_ERROR,
        payload: error,
      });
      return Promise.reject(error);
    });
};

export const uploadEventFile = (event_id, file, communityInputValue = null) => (dispatch, getState) => {
  const uploadUrl = communityInputValue
    ? COMMUNITY_EVENT_FILES_URL(communityInputValue, event_id)
    : `${EVENT_API_URL}${event_id}/files/`;
  const params = {};
  const state = getState();

  if (shouldAppendLocationToRequest(state)) {
    params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
  }

  dispatch({
    type: UPLOAD_EVENT_FILES_START,
    payload: {
      event_id,
      file,
    },
  });

  const form = new FormData();
  form.append('filecontent.file', file);

  return axios.post(uploadUrl, form, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    params,
    ...(communityInputValue ? { skipAuth: true } : {}),
  }).then((response) => {
    dispatch({
      type: UPLOAD_EVENT_FILES_SUCCESS,
      payload: response.data.data,
    });
    return response;
  })
    .catch((error) => {
      dispatch({
        type: UPLOAD_EVENT_FILES_ERROR,
        payload: error,
      });
      return Promise.reject(error);
    });
};

const [fetchEventFeed, fetchNextEventFeedPage, fetchEventFeedCancelToken] = fetchNamedFeedActionCreator(EVENT_FEED_NAME);

export { fetchEventFeed, fetchEventFeedCancelToken, fetchNextEventFeedPage };

// A page of the table's own load of every feed event, apart from the feed.
export const fetchFeedTableEventsPage = (url, cancelToken) => async (dispatch, getState) => {
  try {
    const response = await axios.get(url, { cancelToken });

    dispatch(updateEventStore(...excludeOpenEventIfAlreadyInEventStore(
      response.data.data.results,
      getState().data.eventStore
    )));

    return response.data.data;
  } catch (error) {
    if (!isCancel(error)) {
      console.warn('Failed to fetch a page of the events table', error);
    }

    throw error;
  }
};

const generateNewCancelToken = () => new CancelToken(function executor(cancelFn) {
  mapEventsCancelFn = cancelFn;
});

let mapEventsCancelFn;

export const cancelMapEventsFetch = () => {
  if (mapEventsCancelFn) {
    mapEventsCancelFn();
  }
};

export const fetchMapEvents = (map, parameters) => async (dispatch, getState) => {
  const state = getState();

  let lastKnownBbox;
  if (!map) {
    lastKnownBbox = state?.data?.mapEvents?.bbox;
  }
  if (!map && !lastKnownBbox) return Promise.reject('no map available');

  const bbox = map ? await getBboxParamsFromMap(map) : lastKnownBbox;
  const params = { bbox, ...parameters, include_updates: false, include_notes: false, include_details: false, include_related_events: false };

  if (shouldAppendLocationToRequest(state)) {
    params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
  }

  const eventFilterParamString = calcEventFilterForRequest({ params });

  cancelMapEventsFetch();

  dispatch({
    type: FETCH_MAP_EVENTS_START,
    payload: { bbox },
  });

  let resultsToDate = [];

  const onPageFetch = ({ results: onePageOfResults }) => {
    resultsToDate = [...resultsToDate, ...onePageOfResults];
    dispatch(fetchMapEventsPageSuccess(onePageOfResults));
  };

  return parallelPaginatedQuery(`${EVENTS_API_URL}?${eventFilterParamString}`,
    { cancelToken: generateNewCancelToken() },
    { onPageFetch })
    .then((finalResults) => {
      finalResults && dispatch(fetchMapEventsComplete(finalResults));
    })
    .catch((error) => {
      dispatch(fetchMapEventsError(error));

      if (isCancel(error)) {
        dispatch(fetchMapEventsComplete([]));
      } else if (resultsToDate.length > 0){
        dispatch(fetchMapEventsComplete(resultsToDate));
      }

      return Promise.reject(error);
    });
};

// Only one of these fetches runs at a time; a new call cancels the previous
// one's request.
let fetchRecentEventsIntoRealtimeOverlayCancelFn;

export const cancelFetchRecentEventsIntoRealtimeOverlay = () => {
  if (fetchRecentEventsIntoRealtimeOverlayCancelFn) {
    fetchRecentEventsIntoRealtimeOverlayCancelFn();
  }
};

// Fetches recently-updated events in the current viewport and reconciles each
// with the overlay: events still matching the filter are shown, events that no
// longer match are hidden.
export const fetchRecentEventsIntoRealtimeOverlay = (map) => async (dispatch, getState) => {
  if (!map) {
    return Promise.resolve();
  }

  const params = {
    bbox: await getBboxParamsFromMap(map),
    // Limit to events changed within the overlay's retention window; bodies
    // aren't needed here.
    updated_since: new Date(Date.now() - REALTIME_OVERLAY_WINDOW_MS).toISOString(),
    include_updates: false,
    include_notes: false,
    include_details: false,
    include_related_events: false,
  };

  const state = getState();
  if (shouldAppendLocationToRequest(state)) {
    params.location = calcLocationParamStringForUserLocationCoords(state.view.userLocation.coords);
  }

  cancelFetchRecentEventsIntoRealtimeOverlay();

  // Drop the state filter so resolved events come back too, they're needed
  // below to decide which events to hide versus show.
  const requestFilter = calcEventFilterForRequest({ params, format: 'object' });
  delete requestFilter.state;
  const eventFilterParamString = objectToParamString(requestFilter);

  const cancelToken = new CancelToken((cancelFn) => { fetchRecentEventsIntoRealtimeOverlayCancelFn = cancelFn; });
  try {
    const results = await parallelPaginatedQuery(`${EVENTS_API_URL}?${eventFilterParamString}`, { cancelToken }, {});

    if (results?.length) {
      const recentEvents = excludeOpenEventIfAlreadyInEventStore(results, getState().data.eventStore);
      dispatch(updateEventStore(...recentEvents));

      // Decide show-vs-hide on state alone: it's always present on the event,
      // so this avoids needing the notes/details we deliberately didn't fetch.
      const stateFilter = getState().data.eventFilter?.state;
      recentEvents.forEach((event) => {
        const matchesStateFilter = !stateFilter || stateFilter.includes(event.state);
        dispatch(matchesStateFilter ? addRealtimeOverlayEvent(event.id) : removeRealtimeOverlayEvent(event.id));
      });
    }
  } catch (error) {
    if (!cancelToken.reason && !isCancel(error)) {
      console.warn('error fetching recent events into realtime overlay', error);
    }
  }
};

const fetchMapEventsComplete = results => (dispatch, getState) => {
  const state = getState();

  dispatch({
    type: FETCH_MAP_EVENTS_COMPLETE,
    payload: results,
  });
  dispatch(updateEventStore(...excludeOpenEventIfAlreadyInEventStore(results, state.data.eventStore)));
};

const fetchMapEventsPageSuccess = results => (dispatch, getState) => {
  const state = getState();

  dispatch({
    type: FETCH_MAP_EVENTS_PAGE_SUCCESS,
    payload: results,
  });
  dispatch(updateEventStore(...excludeOpenEventIfAlreadyInEventStore(results, state.data.eventStore)));
};

const fetchMapEventsError = error => ({
  type: FETCH_MAP_EVENTS_ERROR,
  payload: error,
});

const updateEventStore = (...results) => ({
  type: UPDATE_EVENT_STORE,
  payload: results,
});


// higher-order reducers
const namedFeedReducer = (name, reducer = state => state) => globallyResettableReducer((state, action) => {
  const isInitializationCall = state === undefined;
  if (isInitializationCall) return state;

  const { type, payload } = action;

  if (type === CLEAR_EVENT_DATA) {
    return { ...INITIAL_EVENT_FEED_STATE };
  }

  if (type === EVENTS_COUNT_INCREMENT) {
    return reducer(state, action);
  }

  /* socket changes and event updates should affect all feeds */
  if (
    type === UPDATE_EVENT_SUCCESS ||
    type === SOCKET_EVENT_DATA
  ) {

    const id =
      (type === UPDATE_EVENT_SUCCESS)
        ? payload.id
        : payload.event_data.id;

    const stateUpdate = {
      ...state,
      results: union([id], state.results),
    };

    return reducer(stateUpdate, action);
  }

  if (type === ADD_EVENT_TO_FEEDS) {
    return { ...state, results: union([payload], state.results) };
  }

  if (type === REMOVE_EVENT_BY_ID) {
    return {
      ...state,
      results: state.results.filter(id => id !== payload),
    };
  }

  if (name !== action.name) return state;

  // The error belongs to the last request, so a retry shows the feed loading.
  if (type === FEED_FETCH_START && state.error) {
    return omit(state, 'error');
  }

  if (type === FEED_FETCH_SUCCESS

  ) {
    return {
      ...payload,
      results: payload.results.map(event => event.id),
    };
  }
  if (type === FEED_FETCH_ERROR) {
    return isCancel(payload) ? state : {
      ...state,
      error: generateErrorMessageForRequest(payload),
    };
  }
  // A page asked for before the feed was refreshed belongs to the old feed.
  if (type === FEED_FETCH_NEXT_PAGE_SUCCESS && payload.url === state.next) {
    const loadedIds = new Set(state.results);
    return {
      ...state,
      count: payload.count,
      next: payload.next,
      previous: payload.previous,
      results: [...state.results, ...payload.results.map((event) => event.id).filter((id) => !loadedIds.has(id))],
    };
  }

  return reducer(state, action);
}, INITIAL_EVENT_FEED_STATE);

const EMPTY_ARRAY = [];

const applyPatrolLinksToEventStore = (eventStore, patrol, shouldUnlinkUnlistedEvents) => {
  const patrolSegments = patrol.patrol_segments;
  const hasEventsOfEveryLeg = Array.isArray(patrolSegments)
    && patrolSegments.every((patrolSegment) => Array.isArray(patrolSegment.events));
  if (!hasEventsOfEveryLeg) {
    return eventStore;
  }

  const patrolSegmentIds = new Set(patrolSegments.map((patrolSegment) => patrolSegment.id));
  const linkedSegmentIdsByEventId = patrolSegments.reduce((accumulator, patrolSegment) => {
    patrolSegment.events.forEach((event) => {
      accumulator[event.id] = [...(accumulator[event.id] ?? EMPTY_ARRAY), patrolSegment.id];
    });

    return accumulator;
  }, {});

  const isStoredAsLinked = (event) => event.patrols?.includes(patrol.id)
    || event.patrol_segments?.some((patrolSegmentId) => patrolSegmentIds.has(patrolSegmentId));
  const affectedEvents = shouldUnlinkUnlistedEvents
    ? Object.values(eventStore).filter((event) => linkedSegmentIdsByEventId[event.id] || isStoredAsLinked(event))
    : Object.keys(linkedSegmentIdsByEventId).map((eventId) => eventStore[eventId]).filter(Boolean);

  const relinkedEvents = affectedEvents.reduce((accumulator, event) => {
    const eventPatrolSegmentIds = event.patrol_segments ?? EMPTY_ARRAY;
    const eventPatrolIds = event.patrols ?? EMPTY_ARRAY;
    const linkedSegmentIds = linkedSegmentIdsByEventId[event.id] ?? EMPTY_ARRAY;
    const isLinked = linkedSegmentIds.length > 0;
    const storedSegmentIds = eventPatrolSegmentIds
      .filter((patrolSegmentId) => patrolSegmentIds.has(patrolSegmentId));

    if (xor(storedSegmentIds, linkedSegmentIds).length > 0 || isLinked !== eventPatrolIds.includes(patrol.id)) {
      accumulator[event.id] = {
        ...event,
        patrol_segments: [
          ...eventPatrolSegmentIds.filter((patrolSegmentId) => !patrolSegmentIds.has(patrolSegmentId)),
          ...linkedSegmentIds,
        ],
        patrols: isLinked ? union(eventPatrolIds, [patrol.id]) : without(eventPatrolIds, patrol.id),
      };
    }

    return accumulator;
  }, {});

  return Object.keys(relinkedEvents).length > 0 ? { ...eventStore, ...relinkedEvents } : eventStore;
};

// reducers
const INITIAL_STORE_STATE = {};
export const eventStoreReducer = (state, { payload, type }) => {
  switch (type) {
  case CLEAR_EVENT_DATA:
    return { ...INITIAL_STORE_STATE };

  case UPDATE_EVENT_STORE: {
    const toAdd = payload.reduce((accumulator, event) => {
      addNormalizingPropertiesToEventDataFromAPI(event);

      // Fetches that skip details (map, realtime overlay) still answer `event_details: null`; keep loaded ones.
      const keepLoadedDetails = event.event_details === null && !!state[event.id]?.event_details;
      accumulator[event.id] = {
        ...state[event.id],
        ...event,
        ...(keepLoadedDetails && { event_details: state[event.id].event_details }),
      };

      if (event?.is_contained_in?.length) {
        const incidentsToUpdate = event.is_contained_in
          .map(({ related_event: { id } }) => state[id])
          .filter(item => !!item);
        incidentsToUpdate.forEach(incident => {
          const toMerge = accumulator[incident.id] ? accumulator[incident.id] : incident;

          accumulator[incident.id] = {
            ...toMerge,
            contains: toMerge.contains.map(item => {
              if (item.related_event.id !== event.id) return item;
              return {
                ...item,
                related_event: {
                  ...item.related_event, ...event,
                },
              };
            }),
          };
        });
      }

      return accumulator;
    }, {});

    return {
      ...state,
      ...toAdd,
    };
  }

  case UPDATE_EVENT_PATROL_LINKS:
    return applyPatrolLinksToEventStore(state, payload.patrol, payload.shouldUnlinkUnlistedEvents);

  default:
    return state;
  }
};

export const INITIAL_EVENT_FEED_STATE = {
  count: null,
  error: null,
  next: null,
  previous: null,
  results: [],
};

export const eventFeedReducer = namedFeedReducer(EVENT_FEED_NAME, (state, { type, payload }) => {
  if (type === SOCKET_EVENT_DATA) {
    if (state.isExcludingContained && eventBelongsToCollection(payload.event_data)) {
      return {
        ...state,
        results: state.results.filter(id => id !== payload.event_data.id),
      };
    }
  } else if (type === EVENTS_COUNT_INCREMENT) {
    return {
      ...state,
      count: state.count + 1
    };
  }
  return state;
});

// const INITIAL_MAP_EVENTS_STATE = [];

const INITIAL_MAP_EVENTS_STATE = {
  bbox: null,
  events: [],
};

export const mapEventsReducer = globallyResettableReducer((state, { type, payload }) => {
  const extractEventIDs = events => events.map(e => e.id);

  if (type === CLEAR_EVENT_DATA) {
    return { ...INITIAL_MAP_EVENTS_STATE };
  }

  if (type === FETCH_MAP_EVENTS_START) {
    const { bbox } = payload;
    return {
      ...state,
      bbox,
    };
  }
  if (type === FETCH_MAP_EVENTS_PAGE_SUCCESS) {
    return {
      ...state,
      events: union(extractEventIDs(payload), state.events),
    };
  }
  if (type === FETCH_MAP_EVENTS_COMPLETE) {
    return {
      ...state,
      events: extractEventIDs(payload),
    };
  }
  if (type === REMOVE_EVENT_BY_ID) {
    return {
      ...state,
      events: state.events.filter(id => id !== payload),
    };
  }
  if (type === SOCKET_EVENT_DATA) {
    if (!payload.event_data.geojson || !payload.event_data.geojson.geometry) return state;

    return {
      ...state,
      events: union([payload.event_data.id], state.events),
    };
  }
  return state;
}, INITIAL_MAP_EVENTS_STATE);

export default globallyResettableReducer(eventStoreReducer, INITIAL_STORE_STATE);