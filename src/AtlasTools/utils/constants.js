import toolsDocument from '../tools.json';

export const ATLAS_TOOLS = toolsDocument.tools;
export const ATLAS_TOOL_NAMES = ATLAS_TOOLS.map((tool) => tool.name);
export const ATLAS_TOOLS_BY_NAME = Object.fromEntries(ATLAS_TOOLS.map((tool) => [tool.name, tool]));
export const ATLAS_TOOLS_VERSION = toolsDocument.version;

// Opening an event or a patrol still helps without the map, so they do not
// count, and say the map did not move instead.
export const TOOL_NAMES_NEEDING_MAP = new Set([
  'fit-bounds',
  'jump-to',
  'show-analyzer',
  'show-feature',
  'show-subject',
  'show-subject-at-time',
  'show-subject-tracks',
  'show-subjects-heatmap',
]);

export const BATCH_META_KEY = 'com.earthranger/batch';
export const CONTRACT_VERSION_META_KEY = 'com.earthranger/contractVersion';
export const STATUS_META_KEY = 'com.earthranger/status';

export const OTUS_MCP_MESSAGE_TYPE = 'otus:mcp';

export const JSON_RPC_ERROR_CODES = { INVALID_PARAMS: -32602 };

export const TOOL_STATUSES = {
  APPLIED: 'applied',
  CANCELLED: 'cancelled',
  FAILED: 'failed',
  INVALID: 'invalid',
  REFUSED: 'refused',
  SUPERSEDED: 'superseded',
  TIMEOUT: 'timeout',
};

export const LOG_PREFIX = '[atlas-tools]';

export const NAVIGATION_OUTCOMES = {
  BLOCKED: 'blocked',
  OPENED: 'opened',
  PROMPTED: 'prompted',
  REDIRECTED: 'redirected',
};

export const BOUNCE_DELAY_MS = 100;
export const MOVE_END_TIMEOUT_MS = 3000;
// A record's overview shows its title only once it has loaded.
export const PANEL_TITLE_TIMEOUT_MS = 30_000;
export const ROUTE_CHANGE_TIMEOUT_MS = 5000;
// Longer than the slowest tool's own waits, about 10 seconds in all.
export const TOOL_CALL_TIMEOUT_MS = 15_000;
export const TRACK_LOAD_TIMEOUT_MS = 5000;

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

export const FIT_MAX_ZOOM = 17;
export const RECORD_LINK_ZOOM = 16;
export const SUBJECT_ZOOM = 14;

export const ATLAS_CAMERA_STATE_KEY = 'atlasCamera';
