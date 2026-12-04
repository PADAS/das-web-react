import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';

import filterPatrols from './';

const LEADER_ID = '2cc59835-ac53-4b78-b40a-2aa4ab93fe18';

describe('AtlasTools - handlers - filterPatrols', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getPatrolFilter = () => toolContextMock.store.getState().data.patrolFilter;

  test('sets the filter without opening the Patrols feed', async () => {
    const result = await filterPatrols(
      { leaders: [LEADER_ID], status: ['active'], text: 'north' },
      toolContextMock.context
    );

    expect(getPatrolFilter().filter).toEqual(expect.objectContaining({ text: 'north', tracked_by: [LEADER_ID] }));
    expect(getPatrolFilter().status).toEqual(['active']);
    expect(result.content[0].text).toBe('Set the Patrols filter.');
    expect(toolContextMock.environment.history.entries).toHaveLength(1);
  });

  test('opens the Patrols feed when asked to', async () => {
    const result = await filterPatrols({ open: true, text: 'north' }, toolContextMock.context);

    expect(result.content[0].text).toBe('Set the Patrols filter, and opened the Patrols feed.');
    expect(toolContextMock.environment.location.pathname).toBe('/patrols');
  });

  test('refuses a user who may not read patrols', async () => {
    toolContextMock.environment.canReadPatrols = false;

    const result = await filterPatrols({ text: 'north' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getPatrolFilter().filter.text).toBeUndefined();
  });

  test('refuses on a site without patrols', async () => {
    state.view.systemConfig.patrol_enabled = false;

    const result = await filterPatrols({ text: 'north' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });

  test('fails when the Patrols feed does not open', async () => {
    toolContextMock.environment.navigate = jest.fn(() => toolContextMock.environment.routerNavigate('/settings'));

    const result = await filterPatrols({ open: true, text: 'north' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
  });
});
