import { combineReducers } from 'redux';
import localForage from 'localforage';
import { persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import { generateStorageConfig } from './storage-config';
import coordinateReferenceSystemsReducer from '../ducks/coordinate-reference-systems';
import tokenReducer, { masterRequestTokenReducer } from '../ducks/auth';
import eventStoreReducer, { eventFeedReducer, mapEventsReducer } from '../ducks/events';
import communityReducer from '../ducks/community';
import eventCategoriesReducer from '../ducks/event-categories';
import eventTypesReducer from '../ducks/event-types';
import observationsReducer, { sourceProvidersReducer } from '../ducks/observations';
import patrolSchemasReducer from '../ducks/patrol-schemas';
import {
  patrolsFeedReducer,
  patrolStoreReducer,
  patrolTeamAndTrackingOptionsReducer,
  patrolTracksReducer,
} from '../ducks/patrols';
import patrolTypesReducer from '../ducks/patrol-types';
import patrolFilterReducer, { persistenceConfig as patrolFilterPersistenceConfig } from '../ducks/patrol-filter';
import { homeMapReducer, mapsReducer } from '../ducks/maps';
import mapPositionReducer, { persistenceConfig as mapPositionPersistenceConfig } from '../ducks/map-position';
import tracksReducer, { trackSettingsPersistenceConfig, trackSettingsReducer } from '../ducks/tracks';
import mapSubjectReducer, {
  subjectGroupsReducer,
  subjectGroupsStatusReducer,
  subjectsStatusReducer,
  subjectStoreReducer,
} from '../ducks/subjects';
import subjectListFilterReducer from '../ducks/subject-list-filter';
import subjectsTabReducer from '../ducks/subjects-tab';
import subjectSubtypeSchemasReducer from '../ducks/subject-subtype-schemas';
import subjectTypesReducer from '../ducks/subject-types';
import gearReducer from '../ducks/gear';
import systemConfigReducer from '../ducks/system-config';
import systemStatusReducer from '../ducks/system-status';
import {
  heatmapStyleConfigReducer,
  displayMapNamesReducer,
  heatmapSubjectIDsReducer,
  subjectTrackReducer,
  mapLockStateReducer,
  mapDataZoomSimplificationReducer,
  mapLocationSelectionReducer,
  printTitleReducer,
  displayUserLocationReducer,
  bounceEventReducer,
  displayTrackTimepointsReducer,
  reportHeatmapStateReducer,
  displayInactiveRadiosReducer,
  openMapFeatureTypesReducer,
  mapClusterConfigReducer,
  mapClusterConfigMigrations,
  mapLabelPreferencesMigrations,
} from '../ducks/map-ui';
import { mapFeatureHighlightIdReducer } from '../ducks/mapFeatureHighlight';
import popupReducer from '../ducks/popup';
import mapImagesReducer from '../ducks/map-images';
import userPreferencesReducer from '../ducks/user-preferences';
import eventFilterReducer, { persistenceConfig as eventFilterPersistenceConfig } from '../ducks/event-filter';
import mapLayerFilterReducer, { mapLayerFilterPersistenceConfig } from '../ducks/map-layer-filter';
import userReducer, { userProfilesReducer, selectedUserProfileReducer, userLocationAccessGrantedReducer } from '../ducks/user';
import modalsReducer from '../ducks/modals';
import eulaReducer from '../ducks/eula';
import eventSchemaReducer from '../ducks/event-schemas';
import { featureSetsReducer, featureSetsStatusReducer, featureStoreReducer } from '../ducks/features';
import userLocationReducer from '../ducks/location';
import socketActivityReducer from '../ducks/realtime';
import userNotificationReducer from '../ducks/user-notifications';
import baseLayersReducer, { currentBaseLayerReducer } from '../ducks/layers';
import analyzersReducer, { analyzersStatusReducer } from '../ducks/analyzers';
import timeSliderReducer from '../ducks/timeslider';
import externalReportingReducer from '../ducks/external-reporting';
import sideBarReducer from '../ducks/side-bar';
import feedTableSortReducer from '../ducks/feed-table-sort';
import feedTableViewReducer, { persistenceConfig as feedTableViewPersistenceConfig } from '../ducks/feed-table-view';
import otusUnreadThreadsReducer, {
  persistenceConfig as otusUnreadThreadsPersistenceConfig,
} from '../ducks/otus-unread-threads';
import updatedEventsReducer from '../ducks/updated-events';
import locallyEditedEventReducer from '../ducks/locally-edited-event';
import recentEventDataReceivedReducer from '../ducks/recent-event-data-received';
import experimentalFeaturesReducer from '../ducks/experimental-features';
import userContentReducer from '../ducks/user-content';
import realtimeOverlayEventsReducer from '../ducks/events-realtime-overlay';

const tokenPersistenceConfig = generateStorageConfig('token');
const homeMapPersistenceConfig = generateStorageConfig('homeMap');
const userPrefPersistenceConfig = generateStorageConfig('userPreferences');
const mapLabelPreferencesPersistenceConfig = generateStorageConfig(
  'mapLabelPreferences',
  storage,
  0,
  mapLabelPreferencesMigrations
);
const heatmapConfigPersistenceConfig = generateStorageConfig('heatmapConfig');
const userProfilePersistenceConfig = generateStorageConfig('userProfile');
const mapsPersistenceConfig = generateStorageConfig('maps');
const baseLayerPersistenceConfig = generateStorageConfig('baseLayer');
const featureSetsPersistenceConfig = generateStorageConfig('featureSets', localForage);
const analyzersPersistenceConfig = generateStorageConfig('analyzers', localForage);
const mapDataZoomSimplificationConfig = generateStorageConfig('mapDataOnZoom', localForage);
const mapClusterStorageConfig = generateStorageConfig('mapClusterConfig', storage, 1, mapClusterConfigMigrations);
const coordinateReferenceSystemsStorageConfig = generateStorageConfig('coordinateReferenceSystems');
const experimentalFeaturesStorageConfig = generateStorageConfig('experimentalFeatures');

const rootReducer = combineReducers({
  data: combineReducers({
    baseLayers: baseLayersReducer,
    eventStore: eventStoreReducer,
    patrolsFeed: patrolsFeedReducer,
    patrolStore: patrolStoreReducer,
    feedEvents: eventFeedReducer,
    community: communityReducer,
    locallyEditedEvent: locallyEditedEventReducer,
    mapEvents: mapEventsReducer,
    eula: eulaReducer,
    eventFilter: persistReducer(eventFilterPersistenceConfig, eventFilterReducer),
    patrolFilter: persistReducer(patrolFilterPersistenceConfig, patrolFilterReducer),
    eventSchemas: eventSchemaReducer,
    eventCategories: eventCategoriesReducer,
    eventTypes: eventTypesReducer,
    featureSets: persistReducer(featureSetsPersistenceConfig, featureSetsReducer),
    featureSetsStatus: featureSetsStatusReducer,
    featureStore: featureStoreReducer,
    gear: gearReducer,
    mapLayerFilter: persistReducer(
      mapLayerFilterPersistenceConfig,
      mapLayerFilterReducer,
    ),
    analyzerFeatures: persistReducer(analyzersPersistenceConfig, analyzersReducer),
    analyzersStatus: analyzersStatusReducer,
    mapPosition: persistReducer(mapPositionPersistenceConfig, mapPositionReducer),
    maps: persistReducer(mapsPersistenceConfig, mapsReducer),
    mapSubjects: mapSubjectReducer,
    masterRequestCancelToken: masterRequestTokenReducer,
    recentEventDataReceived: recentEventDataReceivedReducer,
    observations: observationsReducer,
    patrolSchemas: patrolSchemasReducer,
    patrolTeamAndTrackingOptions: patrolTeamAndTrackingOptionsReducer,
    patrolTypes: patrolTypesReducer,
    realtimeOverlayEvents: realtimeOverlayEventsReducer,
    reports: externalReportingReducer,
    sourceProviders: sourceProvidersReducer,
    subjectGroups: subjectGroupsReducer,
    subjectGroupsStatus: subjectGroupsStatusReducer,
    subjectsStatus: subjectsStatusReducer,
    subjectStore: subjectStoreReducer,
    subjectSubtypeSchemas: subjectSubtypeSchemasReducer,
    subjectTypes: subjectTypesReducer,
    systemStatus: systemStatusReducer,
    token: persistReducer(tokenPersistenceConfig, tokenReducer),
    tracks: tracksReducer,
    user: userReducer,
    userContent: userContentReducer,
    userProfiles: userProfilesReducer,
    selectedUserProfile: persistReducer(userProfilePersistenceConfig, selectedUserProfileReducer),
    socketUpdates: socketActivityReducer,
  }),
  view: combineReducers({
    coordinateReferenceSystems: persistReducer(coordinateReferenceSystemsStorageConfig, coordinateReferenceSystemsReducer),
    currentBaseLayer: persistReducer(baseLayerPersistenceConfig, currentBaseLayerReducer),
    experimentalFeatures: persistReducer(experimentalFeaturesStorageConfig, experimentalFeaturesReducer),
    homeMap: persistReducer(homeMapPersistenceConfig, homeMapReducer),
    heatmapStyles: persistReducer(heatmapConfigPersistenceConfig, heatmapStyleConfigReducer),
    heatmapSubjectIDs: heatmapSubjectIDsReducer,
    subjectTrackState: subjectTrackReducer,
    patrolTrackState: patrolTracksReducer,
    mapImages: mapImagesReducer,
    mapIsLocked: mapLockStateReducer,
    showMapNames: persistReducer(mapLabelPreferencesPersistenceConfig, displayMapNamesReducer),
    showUserLocation: displayUserLocationReducer,
    showTrackTimepoints: displayTrackTimepointsReducer,
    simplifyMapDataOnZoom: persistReducer(mapDataZoomSimplificationConfig, mapDataZoomSimplificationReducer),
    mapClusterConfig: persistReducer(mapClusterStorageConfig, mapClusterConfigReducer),
    modals: modalsReducer,
    mapLocationSelection: mapLocationSelectionReducer,
    popup: popupReducer,
    userPreferences: persistReducer(userPrefPersistenceConfig, userPreferencesReducer),
    userLocation: userLocationReducer,
    userLocationAccessGranted: userLocationAccessGrantedReducer,
    showReportHeatmap: reportHeatmapStateReducer,
    trackSettings: persistReducer(trackSettingsPersistenceConfig, trackSettingsReducer),
    userNotifications: userNotificationReducer,
    systemConfig: systemConfigReducer,
    timeSliderState: timeSliderReducer,
    printTitle: printTitleReducer,
    mapFeatureHighlightIDs: mapFeatureHighlightIdReducer,
    bounceEventIDs: bounceEventReducer,
    showInactiveRadios: displayInactiveRadiosReducer,
    subjectListFilter: subjectListFilterReducer,
    subjectsTab: subjectsTabReducer,
    openMapFeatureTypeNames: openMapFeatureTypesReducer,
    sideBar: sideBarReducer,
    feedTableSort: feedTableSortReducer,
    feedTableView: persistReducer(feedTableViewPersistenceConfig, feedTableViewReducer),
    otusUnreadThreads: persistReducer(otusUnreadThreadsPersistenceConfig, otusUnreadThreadsReducer),
    updatedEvents: updatedEventsReducer,
  }),
});

export default rootReducer;
