import { CLEAR_AUTH } from '../auth';
import { getKeyIsRestorable } from '../../reducers/storage-config';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { setDefaultDateRange as setDefaultEventDateRange } from '../event-filter';
import { setDefaultDateRange as setDefaultPatrolDateRange } from '../patrol-filter';
import { setSitenameDimension } from '../../utils/analytics';

import systemConfigReducer, { SET_SYSTEM_CONFIG, setSystemConfigFromSystemStatus, INITIAL_STATE } from './';

jest.mock('../../reducers/storage-config', () => ({
  ...jest.requireActual('../../reducers/storage-config'),
  getKeyIsRestorable: jest.fn(),
}));

jest.mock('../event-filter', () => ({
  ...jest.requireActual('../event-filter'),
  setDefaultDateRange: jest.fn(),
}));

jest.mock('../patrol-filter', () => ({
  ...jest.requireActual('../patrol-filter'),
  setDefaultDateRange: jest.fn(),
}));

jest.mock('../../utils/analytics', () => ({
  ...jest.requireActual('../../utils/analytics'),
  setSitenameDimension: jest.fn(),
}));

describe('Ducks - System config', () => {
  beforeEach(() => {
    getKeyIsRestorable.mockImplementation(() => false);
    setDefaultEventDateRange.mockImplementation(() => () => {});
    setDefaultPatrolDateRange.mockImplementation(() => () => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('setSystemConfigFromSystemStatus sets the site name dimension and dispatches the SET_SYSTEM_CONFIG action', async () => {
    const systemStatus = {
      [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
      [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
      [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
      [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
      [SYSTEM_CONFIG_FLAGS.EULA]: true,
      [SYSTEM_CONFIG_FLAGS.GEO_SPAN]: { 'lat': [0, 10], 'lon': [15, 20] },
      [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
      [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
      [SYSTEM_CONFIG_FLAGS.WEBMCP]: true,
      geoPermissionsEnabled: true,
      idp_org_id: 'org_abc',
      preview_features: { [PREVIEW_FEATURES.EVENTS_VECTOR_TILES]: true },
      show_track_days: true,
      site_name: 'Site name',
    };
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus(systemStatus)(dispatch);

    expect(setSitenameDimension).toHaveBeenCalledTimes(1);
    expect(setSitenameDimension).toHaveBeenCalledWith('Site name');
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({
      payload: {
        [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
        [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
        [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
        [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
        [SYSTEM_CONFIG_FLAGS.EULA]: true,
        [SYSTEM_CONFIG_FLAGS.GEOPERMISSIONS]: true,
        [SYSTEM_CONFIG_FLAGS.GEO_SPAN]: { 'lat': [0, 10], 'lon': [15, 20] },
        [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
        [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
        [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
        [SYSTEM_CONFIG_FLAGS.WEBMCP]: true,
        otusUrl: null,
        previewFeatures: { [PREVIEW_FEATURES.EVENTS_VECTOR_TILES]: true },
        require_idp: false,
        site_slug: null,
        sitename: 'Site name',
        support_managed_users: false,
        showTrackDays: true,
        userConfigLoaded: true,
      },
      type: SET_SYSTEM_CONFIG,
    });
  });

  test('setSystemConfigFromSystemStatus forwards the site slug that names the managed-user connection', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name', site_slug: 'gdl-zoo' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ site_slug: 'gdl-zoo' }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus reports a null site slug on a server that does not send one', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ site_slug: null }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus forwards that the site supports managed users', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name', support_managed_users: true })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ support_managed_users: true }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus treats a server that does not send the flag as not supporting managed users', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ support_managed_users: false }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus sets the Otus URL from the system status payload', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({
      otus_settings: { url: 'https://otus.pamdas.org' },
      site_name: 'Site name',
    })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: 'https://otus.pamdas.org' }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus keeps an Otus URL served over http', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({
      otus_settings: { url: 'http://localhost:8080' },
      site_name: 'Site name',
    })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: 'http://localhost:8080' }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus ignores a relative Otus URL', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ otus_settings: { url: '/otus' }, site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: null }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus ignores an Otus URL that carries no scheme', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ otus_settings: { url: 'otus.pamdas.org' }, site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: null }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus ignores an Otus URL whose scheme is not http or https', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({
      otus_settings: { url: 'javascript:alert(1)' },
      site_name: 'Site name',
    })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: null }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus warns about the invalid Otus URL it ignores', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    setSystemConfigFromSystemStatus({ otus_settings: { url: 'otus.pamdas.org' }, site_name: 'Site name' })(jest.fn());

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn)
      .toHaveBeenCalledWith('Ignoring an invalid Otus URL from the system status', 'otus.pamdas.org');
  });

  test('setSystemConfigFromSystemStatus treats a missing Tableau flag as Tableau off', () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ [SYSTEM_CONFIG_FLAGS.TABLEAU]: false }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus treats a missing WebMCP flag as WebMCP on', () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ [SYSTEM_CONFIG_FLAGS.WEBMCP]: true }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus turns WebMCP off when the server does', () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ [SYSTEM_CONFIG_FLAGS.WEBMCP]: false, site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ [SYSTEM_CONFIG_FLAGS.WEBMCP]: false }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus reports a null Otus URL on a server that does not send Otus settings', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: null }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus reports a null Otus URL when the Otus settings carry an empty URL', async () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({ otus_settings: { url: '' }, site_name: 'Site name' })(dispatch);

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: null }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus does not warn about the empty Otus URL of a tenant without Otus', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    setSystemConfigFromSystemStatus({ otus_settings: { url: '' }, site_name: 'Site name' })(jest.fn());

    expect(console.warn).not.toHaveBeenCalled();
  });

  test('setSystemConfigFromSystemStatus prefers the environment override over the Otus URL in the status payload', async () => {
    jest.doMock('../../constants', () => ({
      ...jest.requireActual('../../constants'),
      REACT_APP_OTUS_URL: 'https://otus.local.pamdas.org',
    }));
    const dispatch = jest.fn();

    try {
      jest.isolateModules(() => {
        require('./').setSystemConfigFromSystemStatus({
          otus_settings: { url: 'https://otus.pamdas.org' },
          site_name: 'Site name',
        })(dispatch);
      });
    } finally {
      jest.dontMock('../../constants');
    }

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      payload: expect.objectContaining({ otusUrl: 'https://otus.local.pamdas.org' }),
      type: SET_SYSTEM_CONFIG,
    }));
  });

  test('setSystemConfigFromSystemStatus sets the default event date range', async () => {
    const systemStatus = {
      [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
      [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
      [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
      [SYSTEM_CONFIG_FLAGS.DEFAULT_EVENT_FILTER_FROM_DAYS]: 3,
      [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
      [SYSTEM_CONFIG_FLAGS.EULA]: true,
      [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
      [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
      geoPermissionsEnabled: true,
      show_track_days: true,
      site_name: 'Site name',
    };
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus(systemStatus)(dispatch);

    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(setDefaultEventDateRange).toHaveBeenCalledTimes(1);
  });

  test('setSystemConfigFromSystemStatus sets the default event date range for a restored event filter', async () => {
    getKeyIsRestorable.mockImplementation(() => true);

    const systemStatus = {
      [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
      [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
      [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
      [SYSTEM_CONFIG_FLAGS.DEFAULT_EVENT_FILTER_FROM_DAYS]: 3,
      [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
      [SYSTEM_CONFIG_FLAGS.EULA]: true,
      [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
      [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
      geoPermissionsEnabled: true,
      show_track_days: true,
      site_name: 'Site name',
    };
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus(systemStatus)(dispatch);

    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(setDefaultEventDateRange).toHaveBeenCalledTimes(1);
  });

  test('setSystemConfigFromSystemStatus sets the default patrol date range', async () => {
    const systemStatus = {
      [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
      [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
      [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
      [SYSTEM_CONFIG_FLAGS.DEFAULT_PATROL_FILTER_FROM_DAYS]: 3,
      [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
      [SYSTEM_CONFIG_FLAGS.EULA]: true,
      [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
      [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
      [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
      geoPermissionsEnabled: true,
      show_track_days: true,
      site_name: 'Site name',
    };
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus(systemStatus)(dispatch);

    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(setDefaultPatrolDateRange).toHaveBeenCalledTimes(1);
  });

  test('setSystemConfigFromSystemStatus leaves Tableau and Otus alone without the user config', () => {
    const dispatch = jest.fn();

    setSystemConfigFromSystemStatus({
      [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
      otus_settings: { url: 'https://otus.pamdas.org' },
      site_name: 'Site name',
    }, { includeUserConfig: false })(dispatch);

    const { payload } = dispatch.mock.calls[0][0];
    expect(payload).not.toHaveProperty(SYSTEM_CONFIG_FLAGS.TABLEAU);
    expect(payload).not.toHaveProperty('otusUrl');
    expect(payload).not.toHaveProperty('userConfigLoaded');
  });

  describe('systemConfigReducer', () => {
    test('returns the initial state', async () => {
      expect(systemConfigReducer(undefined, {})).toEqual(INITIAL_STATE);
    });

    test('clears Tableau and the Otus URL when the user signs out', () => {
      const state = {
        ...INITIAL_STATE,
        [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
        otusUrl: 'https://otus.pamdas.org',
        sitename: 'Site name',
        userConfigLoaded: true,
      };

      expect(systemConfigReducer(state, { payload: {}, type: CLEAR_AUTH })).toEqual({
        ...INITIAL_STATE,
        sitename: 'Site name',
      });
    });

    test('handles a SET_SYSTEM_CONFIG action', async () => {
      const payload = {
        [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
        [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
        [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
        [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
        [SYSTEM_CONFIG_FLAGS.EULA]: true,
        [SYSTEM_CONFIG_FLAGS.GEOPERMISSIONS]: true,
        [SYSTEM_CONFIG_FLAGS.GEO_SPAN]: { 'lat': [0, 10], 'lon': [15, 20] },
        [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
        [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
        [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
        [SYSTEM_CONFIG_FLAGS.WEBMCP]: true,
        previewFeatures: { [PREVIEW_FEATURES.EVENTS_VECTOR_TILES]: true },
        showTrackDays: true,
        sitename: 'Site name',
      };
      const action = { payload, type: SET_SYSTEM_CONFIG };
      const expectedState = {
        [SYSTEM_CONFIG_FLAGS.ALERTS]: true,
        [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
        [SYSTEM_CONFIG_FLAGS.DAILY_REPORT]: true,
        [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
        [SYSTEM_CONFIG_FLAGS.EULA]: true,
        [SYSTEM_CONFIG_FLAGS.GEOPERMISSIONS]: true,
        [SYSTEM_CONFIG_FLAGS.GEO_SPAN]: { 'lat': [0, 10], 'lon': [15, 20] },
        [SYSTEM_CONFIG_FLAGS.KML_EXPORT]: true,
        [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true,
        [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        [SYSTEM_CONFIG_FLAGS.TABLEAU]: true,
        [SYSTEM_CONFIG_FLAGS.WEBMCP]: true,
        otusUrl: null,
        previewFeatures: { [PREVIEW_FEATURES.EVENTS_VECTOR_TILES]: true },
        require_idp: null,
        showTrackDays: true,
        site_slug: null,
        sitename: 'Site name',
        support_managed_users: false,
        userConfigLoaded: false,
      };

      expect(systemConfigReducer(INITIAL_STATE, action)).toEqual(expectedState);
    });
  });
});
