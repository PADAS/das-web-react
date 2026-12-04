import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { UPDATE_PATROL_FILTER } from '../../../ducks/patrol-filter';

import filterPatrols from './';

const LEADER_ID = '2cc59835-ac53-4b78-b40a-2aa4ab93fe18';

describe('AtlasTools - tools - filterPatrols', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  const getFilterUpdate = () => toolContextMock.store.getActions()
    .find((action) => action.type === UPDATE_PATROL_FILTER)?.payload;

  test('sets the filter and opens the Patrols feed', async () => {
    const result = await filterPatrols({
      leaders: [LEADER_ID],
      status: ['active'],
      text: 'north',
      until: null,
    }, toolContextMock.context);

    expect(getFilterUpdate()).toEqual({
      filter: {
        date_range: { lower: '2026-11-01T00:00:00.000Z', upper: null },
        text: 'north',
        tracked_by: [LEADER_ID],
      },
      status: ['active'],
    });
    expect(result.content[0].text).toBe('Set the Patrols filter and opened the Patrols feed.');
    expect(toolContextMock.environment.navigate).toHaveBeenCalledWith('/patrols', undefined, undefined);
  });

  test('refuses a user who may not read patrols', async () => {
    toolContextMock.environment.canReadPatrols = false;

    const result = await filterPatrols({ text: 'north' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(getFilterUpdate()).toBeUndefined();
  });

  test('refuses on a site without patrols', async () => {
    state.view.systemConfig.patrol_enabled = false;

    const result = await filterPatrols({ text: 'north' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
  });

  test('fails when the Patrols feed does not open', async () => {
    toolContextMock.environment.navigate = jest.fn();

    const result = await filterPatrols({ text: 'north' }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.FAILED);
  });
});
