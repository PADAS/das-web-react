import * as packageJson from '../../package.json';
import { COLOR_TOKENS, withOpacity } from '../utils/colors';
import * as layoutVariables from '../common/styles/layout.module.scss';

const { buildbranch, buildnum } = packageJson;

export const REACT_APP_DAS_AUTH_TOKEN_URL = import.meta.env.REACT_APP_DAS_AUTH_TOKEN_URL;
export const REACT_APP_MAPBOX_TOKEN = import.meta.env.REACT_APP_MAPBOX_TOKEN;
export const REACT_APP_DAS_API_URL = import.meta.env.REACT_APP_DAS_API_URL;
export const REACT_APP_DAS_API_V2_URL = import.meta.env.REACT_APP_DAS_API_V2_URL;
export const REACT_APP_ROUTE_PREFIX = import.meta.env.REACT_APP_ROUTE_PREFIX;
export const REACT_APP_GA4_TRACKING_ID = import.meta.env.REACT_APP_GA4_TRACKING_ID;
export const REACT_APP_BASE_MAP_STYLES = import.meta.env.REACT_APP_BASE_MAP_STYLES;
export const REACT_APP_DEFAULT_EVENT_FILTER_FROM_DAYS = import.meta.env.REACT_APP_DEFAULT_EVENT_FILTER_FROM_DAYS;
export const REACT_APP_DEFAULT_PATROL_FILTER_FROM_DAYS = import.meta.env.REACT_APP_DEFAULT_PATROL_FILTER_FROM_DAYS;
export const REACT_APP_OTUS_URL = import.meta.env.REACT_APP_OTUS_URL;

export const DAS_HOST = import.meta.env.REACT_APP_DAS_HOST
  || `${window.location.protocol}//${window.location.host}`;

export const CLIENT_BUILD_VERSION = `${buildbranch}-${buildnum}`;

export const MIN_ZOOM = 2.5;
export const MAX_ZOOM = 20;

export const CLUSTER_CLICK_ZOOM_THRESHOLD = 13;
export const CLUSTERS_MAX_ZOOM = MAX_ZOOM - 1;
export const CLUSTERS_RADIUS = 40;

// How long socket/seed-loaded events are owned by the realtime overlay before
// being pruned, by which point the vector tile has refreshed to include them.
export const REALTIME_OVERLAY_WINDOW_MS = 10 * 60 * 1000;

export const EVENT_TILE_FILTER_DEBOUNCE_MS = 400;

export const API_URL = `${DAS_HOST}${REACT_APP_DAS_API_URL}`;
export const API_V2_URL = `${DAS_HOST}${REACT_APP_DAS_API_V2_URL}`;

// Server-owned (Django) account-linker page for the EarthRanger Identity (Auth0)
// migration. Reachable before auth.
export const ACCOUNT_LINKER_URL = `${DAS_HOST}/auth/link-accounts/`;

export const PRIVACY_NOTICE_URL = 'https://allenai.org/privacy';

// What a read-only field shows in place of a value it was never given.
export const EMPTY_VALUE = '-';

export const STATUSES = {
  HEALTHY_STATUS: 'HEALTHY',
  WARNING_STATUS: 'WARNING',
  UNHEALTHY_STATUS: 'UNHEALTHY',
  UNKNOWN_STATUS: 'UNKNOWN',
};

export const PATROL_UI_STATES = {
  ACTIVE: { key: 'active', status: 'open' },
  CANCELLED: { key: 'cancelled', status: 'cancelled' },
  DONE: { key: 'done', status: 'done' },
  INVALID: { key: 'invalid', status: 'cancelled' },
  PAUSED: { key: 'paused', status: 'paused' },
  READY_TO_START: { key: 'readyToStart', status: 'ready' },
  SCHEDULED: { key: 'scheduled', status: 'scheduled' },
  START_OVERDUE: { key: 'startOverdue', status: 'start-overdue' },
};

export const PATROL_API_STATES = {
  OPEN: 'open',
  DONE: 'done',
  CANCELLED: 'cancelled',
};

export const PATROL_TYPE_QUERY_PARAMETER = 'patrol-type';

export const TAB_KEYS = {
  EVENTS: 'events',
  GEAR: 'gear',
  LAYERS: 'layers',
  // The URL uses the tab's new name, Atlas; the code still calls it Otus.
  OTUS: 'atlas',
  PATROLS: 'patrols',
  SETTINGS: 'settings',
  SUBJECTS: 'subjects',
};

// Set on the entry the app opened on once its state is replaced, as that
// drops the 'default' key that tells it apart.
export const FIRST_HISTORY_ENTRY_STATE_KEY = 'isFirstHistoryEntry';

// The open sidebar panel, and its title: a tab's heading, or a record's title,
// marked with data-sidebar-panel-title.
export const SIDEBAR_PANEL_ID = 'side-bar-panel';
export const SIDEBAR_PANEL_TITLE_ID = 'side-bar-tab-header';
export const SIDEBAR_PANEL_TITLE_SELECTOR = '[data-sidebar-panel-title]';

export const TIME_SLIDER_ID = 'time-slider';
export const TIME_SLIDER_MAP_CONTROL_ID = 'time-slider-map-control';
export const TIME_SLIDER_RANGE_ID = 'time-slider-range';

export const MAP_ICON_SIZE = 30;
export const MAP_ICON_SCALE = 2;

// keep this in sync with `/common/styles/_layout.scss`
const mdLayoutWidthMax = `(max-width: ${layoutVariables.mediumWidthMax}`;
const mdLayoutWidthMin = `(min-width: ${layoutVariables.mediumWidthMin})`;
const lgLayoutWidthMin = `(min-width: ${layoutVariables.largeWidthMin})`;
const xlLayoutWidthMin = `(min-width: ${layoutVariables.extraLargeWidthMin})`;

export const BREAKPOINTS = {
  screenIsMediumLayoutOrLarger: window.matchMedia(mdLayoutWidthMin),
  screenIsSmallerThanLargeLayout: window.matchMedia(mdLayoutWidthMax),
  screenIsLargeLayoutOrLarger: window.matchMedia(lgLayoutWidthMin),
  screenIsExtraLargeWidth: window.matchMedia(xlLayoutWidthMin),
};

export const SIDEBAR_WIDTH_PIXELS = 576;
export const SIDEBAR_DETAIL_VIEW_WIDTH_PIXELS = 736;
// Room for the map controls plus some map beside a resizable panel.
export const MIN_VISIBLE_MAP_WIDTH_PIXELS = 240;

// Keep in sync with --expanded-vertical-nav-width in App.scss.
export const EXPANDED_VERTICAL_NAV_WIDTH_PIXELS = 256;

export const NAVIGATION_MENU_BUTTON_ID = 'navigation-menu-button';
export const NAVIGATION_MENU_ID = 'navigation-menu';

// Keep in sync with --vertical-nav-width in App.scss.
export const VERTICAL_NAV_RAIL_WIDTH_PIXELS = 44;

export const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  '[role="button"]:not([aria-disabled="true"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

// The menus inside a popover are positioned fixed, which a transformed popover
// would anchor to itself rather than to the viewport.
export const POPOVER_POPPER_CONFIG = { modifiers: [{ name: 'computeStyles', options: { gpuAcceleration: false } }] };

// On small screens a top bar popover drops centered on the screen rather than
// from its toggle, which would leave it lopsided.
export const TOP_BAR_POPOVER_POPPER_CONFIG = {
  modifiers: [
    ...POPOVER_POPPER_CONFIG.modifiers,
    {
      enabled: true,
      fn: ({ state }) => {
        if (!BREAKPOINTS.screenIsMediumLayoutOrLarger.matches) {
          state.modifiersData.popperOffsets.x = (document.documentElement.clientWidth - state.rects.popper.width) / 2;
        }
      },
      name: 'centerOnSmallScreens',
      phase: 'main',
      requiresIfExists: ['preventOverflow'],
    },
  ],
};

export const LAYER_IDS = {
  ANALYZER_LINES_CRITICAL: 'analyzer-line-critical',
  ANALYZER_LINES_WARNING: 'analyzer-line-warning',
  ANALYZER_POLYS_CRITICAL: 'analyzer-polygon-critical',
  ANALYZER_POLYS_WARNING: 'analyzer-polygon-warning',
  COORDINATE_REFERENCE_SYSTEM_BBOX: 'coordinate-reference-system-bbox-layer',
  CURRENT_USER_LOCATION_ICON: 'current-user-location-icon-layer',
  CLUSTER_POLYGON_LAYER_ID: 'cluster-polygon-layer',
  CLUSTERED_STATIC_SENSORS_LAYER: 'clustered_static_sensors_layer',
  CLUSTERS_LAYER_ID: 'clusters-layer',
  EVENT_CLUSTER_COUNT_SYMBOLS: 'event_cluster_count',
  EVENT_GEOMETRY_LAYER: 'event-geometry-layer',
  EVENT_SYMBOLS: 'event_symbols',
  EVENTS_REALTIME_OVERLAY_GEOMETRY: 'events-realtime-overlay-geometry',
  EVENTS_REALTIME_OVERLAY_SYMBOLS: 'event_symbols-realtime-overlay',
  EVENTS_VECTOR_CENTROID_SYMBOLS: 'event_symbols-vector-centroid',
  EVENTS_VECTOR_CLUSTER_SYMBOLS: 'event_symbols-vector-cluster',
  EVENTS_VECTOR_GEOMETRY: 'events-vector-geometry',
  EVENTS_VECTOR_SYMBOLS: 'events-vector-symbols',
  FORM_LOCATION_MARKERS: 'form-location-markers-layer',
  GEAR_LINE: 'gear-line-layer',
  GEAR_LINE_HIT: 'gear-line-hit-layer',
  GEAR_POINT: 'gear-point-layer',
  HEATMAP_LAYER: 'heatmap',
  ISOCHRONE_LAYER: 'isochrone',
  MESSAGE_BADGES: 'MESSAGE_BADGES_LAYER',
  MOUSE_MARKER_LAYER: 'mouse-marker-layer',
  PATROL_SYMBOLS: 'patrol_symbols',
  SECOND_STATIC_SENSOR_PREFIX: 'icons-layer-',
  SKY_LAYER: 'sky',
  SPATIAL_FEATURE_LABELS: 'spatial-features-labels',
  STATIC_SENSOR: 'static_sensor',
  SUBJECT_SYMBOLS: 'subject-symbol-layer',
  TOPMOST_STYLE_LAYER: 'feature-separation-layer',
  TRACKS_LINES: 'track-layer',
  TRACKS_SOURCE: 'track-source',
  TRACK_TIMEPOINTS: 'track-layer-points',
  UNCLUSTERED_STATIC_SENSORS_LAYER: 'unclustered_static_sensors_layer',
};

export const SOURCE_IDS = {
  ANALYZER_LINES_CRITICAL_SOURCE: 'analyzer-line-critical-source',
  ANALYZER_LINES_WARNING_SOURCE: 'analyzer-line-warning-source',
  ANALYZER_POLYS_CRITICAL_SOURCE: 'analyzer-polygon-critical-source',
  ANALYZER_POLYS_WARNING_SOURCE: 'analyzer-polygon-warning-source',
  COORDINATE_REFERENCE_SYSTEM_BBOX: 'coordinate-reference-system-bbox-source',
  CLUSTER_POLYGON_SOURCE_ID: 'cluster-polygon-source',
  CLUSTERS_SOURCE_ID: 'clusters-source',
  CURRENT_USER_LOCATION_SOURCE: 'current-user-location-source',
  EVENT_GEOMETRY: 'event-geometry-source',
  EVENTS_REALTIME_OVERLAY_POLYGON_SOURCE: 'events-realtime-overlay-polygon-source',
  EVENTS_REALTIME_OVERLAY_SOURCE: 'events-realtime-overlay-source',
  EVENTS_VECTOR_SOURCE: 'events-vector-source',
  FORM_LOCATION_MARKERS: 'form-location-markers-source',
  MAP_FEATURES_LINES_SOURCE: 'feature-line-source',
  MAP_FEATURES_POLYGONS_SOURCE: 'feature-polygon-source',
  MAP_FEATURES_SYMBOLS_SOURCE: 'feature-symbol-source',
  MOUSE_MARKER_SOURCE: 'mouse-marker-source',
  GEAR_FEATURES: 'gear-features-source',
  SUBJECT_SYMBOLS: 'subject-symbol-source',
  UNCLUSTERED_EVENTS_SOURCE: 'events-data-unclustered',
};

export const DEFAULT_SHOW_NAMES_IN_MAP_CONFIG = {
  [LAYER_IDS.SUBJECT_SYMBOLS]: { key: 'subjects', enabled: true },
  [LAYER_IDS.STATIC_SENSOR]: { key: 'stationary_subjects', enabled: false },
  [LAYER_IDS.EVENT_SYMBOLS]: { key: 'reports', enabled: true },
  [LAYER_IDS.PATROL_SYMBOLS]: { key: 'patrols', enabled: true },
  [LAYER_IDS.SPATIAL_FEATURE_LABELS]: { key: 'features', enabled: false },
};

export const SYSTEM_CONFIG_FLAGS = {
  ALERTS: 'alerts_enabled',
  ANALYZERS: 'analyzers_enabled',
  DAILY_REPORT: 'daily_report_enabled',
  DEFAULT_EVENT_FILTER_FROM_DAYS: 'default_event_filter_from_days',
  DEFAULT_PATROL_FILTER_FROM_DAYS: 'default_patrol_filter_from_days',
  EULA: 'eula_enabled',
  EVENTS: 'events_enabled',
  GEOPERMISSIONS: 'geopermissions_enabled',
  KML_EXPORT: 'export_kml_enabled',
  PATROL_MANAGEMENT: 'patrol_enabled',
  SPATIAL_FEATURES: 'spatial_features_enabled',
  SUBJECTS: 'subjects_enabled',
  TABLEAU: 'tableau_enabled',
  GEO_SPAN: 'geo_span',
};

export const PREVIEW_FEATURES = {
  EVENTS_VECTOR_TILES: 'events_vector_tiles',
  PATROL_SCHEMAS: 'patrol_schemas',
  SUBJECT_SCHEMAS: 'subject_schemas',
};

export const IF_IS_GENERIC = (ifGeneric, ifNonGeneric) => ['case',
  ['in', 'generic', ['get', 'image']], ifGeneric,
  ifNonGeneric,
];

export const SYMBOL_ICON_SIZE_EXPRESSION = [
  'interpolate', ['exponential', 0.5], ['zoom'],
  0, IF_IS_GENERIC(0.1 / MAP_ICON_SCALE, 0.2 / MAP_ICON_SCALE),
  14, IF_IS_GENERIC(0.5 / MAP_ICON_SCALE, 1 / MAP_ICON_SCALE),
  // MAX_ZOOM, IF_IS_GENERIC(0.75/MAP_ICON_SCALE, 1.1/MAP_ICON_SCALE),
];

export const SYMBOL_TEXT_SIZE_EXPRESSION = [
  'interpolate', ['exponential', 0.5], ['zoom'],
  0, 5,
  6, 8,
  14, 13,
];

export const DEFAULT_SYMBOL_LAYOUT = {
  'icon-allow-overlap': ['step', ['zoom'], false, 10, true],
  'icon-anchor': 'center',
  'icon-image': ['concat',
    ['get', 'image'], '-',
    ['case',
      ['has', 'width'], ['get', 'width'],
      'x'],
    '-',
    ['case',
      ['has', 'height'], ['get', 'height'],
      'x'],
  ],
  /* keep the above icon-image expression aligned with the output of `calcImgIdFromUrlForMapImages`, found in utils/img */
  'icon-size': SYMBOL_ICON_SIZE_EXPRESSION,
  'text-allow-overlap': ['step', ['zoom'], false, 10, true],
  'text-anchor': 'top',
  'text-offset': [0, .75],
  'text-field': '{title}',
  'text-justify': 'center',
  'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
  'text-size': SYMBOL_TEXT_SIZE_EXPRESSION,
};

export const DEFAULT_SYMBOL_PAINT = {
  'text-halo-color': withOpacity(COLOR_TOKENS['greyscale-white'], 70),
  'text-halo-width': 1,
  'text-halo-blur': 1,
  'text-translate-anchor': 'viewport'
};

export const EVENT_STATE_CHOICES = [
  {
    label: 'Active',
    value: ['active', 'new'],
    key: 'active'
  },
  {
    label: 'Review',
    value: ['review'],
    key: 'review'
  },
  {
    label: 'Resolved',
    value: ['resolved'],
    key: 'resolved'
  },
  {
    label: 'All',
    value: null,
    key: 'all'
  },
];

export const EVENT_FORM_STATES = {
  ACTIVE: 'active',
  NEW_LEGACY: 'new',
  RESOLVED: 'resolved',
  REVIEW: 'review',
};

// TODO i18n: Remove the display values once all translations are done
export const REPORT_PRIORITY_HIGH = {
  display: 'Red',
  key: 'red',
  value: 300,
};

export const REPORT_PRIORITY_MEDIUM = {
  display: 'Amber',
  key: 'amber',
  value: 200,
};

export const REPORT_PRIORITY_LOW = {
  display: 'Green',
  key: 'green',
  value: 100,
};

export const REPORT_PRIORITY_NONE = {
  display: 'None',
  key: 'none',
  value: 0,
};

export const REPORT_PRIORITIES = [
  REPORT_PRIORITY_HIGH,
  REPORT_PRIORITY_MEDIUM,
  REPORT_PRIORITY_LOW,
  REPORT_PRIORITY_NONE
];

export const GEOLOCATOR_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 10000,
};

export const DEFAULT_TOAST_CONFIG = {
  closeOnClick: false,
  position: 'top-right',
  type: 'error',
};

export const MAPBOX_STYLE_LAYER_SOURCE_TYPES = ['mapbox_style'];
export const GOOGLE_LAYER_SOURCE_TYPES = ['google_map'];
export const TILE_LAYER_SOURCE_TYPES = ['tile_server', 'mapbox_tiles', 'wms_basemap'];
export const VALID_LAYER_SOURCE_TYPES = [...MAPBOX_STYLE_LAYER_SOURCE_TYPES, /* ...GOOGLE_LAYER_SOURCE_TYPES, */ ...TILE_LAYER_SOURCE_TYPES];

export const DEFAULT_SHOW_TRACK_DAYS = 7;

export const EXTERNAL_SAME_DOMAIN_ROUTES = [
  '/admin',
  '/admin/',
];

export const PERMISSION_KEYS = {
  ALERT_RULES: 'alertrule',
  EVENTS: 'event',
  EVENT_RELATED_SEGMENTS: 'event_related_segments',
  EVENT_RELATIONSHIPS: 'event_relationship',
  MESSAGES: 'message',
  OBSERVATIONS: 'observation',
  PATROLS: 'patrol',
  PATROL_TYPES: 'patroltype',
};

export const PERMISSIONS = {
  CREATE: 'add',
  READ: 'view',
  UPDATE: 'change',
  DELETE: 'delete',
  EXPORT: 'export',
};

export const SUBJECT_FEATURE_CONTENT_TYPE = 'observations.subject';

export const GEAR_FEATURE_CONTENT_TYPE = 'buoy.gear';

export const ASCENDING_SORT_ORDER = 'asc';
export const DESCENDING_SORT_ORDER = 'desc';

export const VALID_EVENT_GEOMETRY_TYPES = {
  POLYGON: 'Polygon',
  POINT: 'Point',
};

export const SUPPORTED_LANGUAGES = {
  'en-US': 'English (United States)',
  es: 'Español',
  fr: 'Français',
  'ne-NP': 'नेपाली',
  pt: 'Português',
  sw: 'Swahili',
};

export const FEATURE_FLAGS = {};

export const DEVELOPMENT_FEATURE_FLAGS = {
  // On while the table is previewed; turned off per user in Settings > General.
  FEED_TABLE: true,
};

export const LINK_TYPES = { PATROL: 'patrol', EVENT: 'event' };

export const EVENT_LINK_TARGET_TYPES = { INCIDENT: 'incident', PATROL: 'patrol' };

export const EVENT_SORT_OPTIONS = [
  { value: 'updated_at', key: 'updatedAtLabel' },
  { value: 'created_at', key: 'createdAtLabel' },
  { value: 'event_time', key: 'eventTimeLabel' },
  { value: 'serial_number', key: 'serialNumberLabel' },
];

export const MAP_LAYER_SORT_VALUES = {
  ALPHABETICAL: 'alphabetical',
  LAST_UPDATE: 'last_update',
};

export const MAP_LAYER_SORT_OPTIONS = [
  { value: 'last_update', key: 'lastUpdate' },
  { value: 'alphabetical', key: 'alphabetical' },
];

export const SORT_DIRECTION = { up: 'up', down: 'down' };

export const DEFAULT_EVENT_SORT = [SORT_DIRECTION.down, EVENT_SORT_OPTIONS[0]];

export const BOOTSTRAP_DEFAULTS = {
  COLLAPSE_TRANSITION_TIME: 300,
  MODAL_ZINDEX: 1055,
};

export const TIME_OF_DAY_PERIODS = [
  {
    rangeString: '12:01 - 15:00',
    rangeMinutesMin: 721,
    rangeMinutesMax: 900,
    colorToken: 'ui-data-sequential-sequential-1'
  },
  {
    rangeString: '15:01 - 18:00',
    rangeMinutesMin: 901,
    rangeMinutesMax: 1080,
    colorToken: 'ui-data-sequential-sequential-2'
  },
  {
    rangeString: '18:01 - 21:00',
    rangeMinutesMin: 1081,
    rangeMinutesMax: 1260,
    colorToken: 'ui-data-sequential-sequential-3'
  },
  {
    rangeString: '21:01 - 00:00',
    rangeMinutesMin: 1261,
    rangeMinutesMax: 1440,
    colorToken: 'ui-data-sequential-sequential-4'
  },
  {
    rangeString: '00:01 - 03:00',
    rangeMinutesMin: 1,
    rangeMinutesMax: 180,
    colorToken: 'ui-data-sequential-sequential-5'
  },
  {
    rangeString: '03:01 - 06:00',
    rangeMinutesMin: 181,
    rangeMinutesMax: 360,
    colorToken: 'ui-data-sequential-sequential-6'
  },
  {
    rangeString: '06:01 - 09:00',
    rangeMinutesMin: 361,
    rangeMinutesMax: 540,
    colorToken: 'ui-data-sequential-sequential-7'
  },
  {
    rangeString: '09:01 - 12:00',
    rangeMinutesMin: 541,
    rangeMinutesMax: 720,
    colorToken: 'ui-data-sequential-sequential-8'
  }
];

export const TRACKING_CONTROL_STATES = {
  FULLY_HEATMAPPED: 'FULLY_HEATMAPPED',
  PARTIALLY_HEATMAPPED: 'PARTIALLY_HEATMAPPED',
  FULLY_PINNED: 'FULLY_PINNED',
  PARTIALLY_PINNED: 'PARTIALLY_PINNED',
  FULLY_VISIBLE: 'FULLY_VISIBLE',
  PARTIALLY_VISIBLE: 'PARTIALLY_VISIBLE',
};