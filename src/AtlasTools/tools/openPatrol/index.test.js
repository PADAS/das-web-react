import { createAtlasToolsState, createToolContextMock } from '../../../__test-helpers/atlasTools';
import { fetchPatrol, updatePatrolTrackState } from '../../../ducks/patrols';
import { RECORD_LINK_ZOOM, STATUS_META_KEY, TOOL_STATUSES } from '../../utils/constants';
import { scheduledPatrol } from '../../../__test-helpers/fixtures/patrols';

import openPatrol from './';

jest.mock('../../../ducks/patrols', () => ({
  __esModule: true,
  ...jest.requireActual('../../../ducks/patrols'),
  fetchPatrol: jest.fn(),
}));

const START_POINT = [-103.40970236937243, 20.73511376906127];

describe('AtlasTools - tools - openPatrol', () => {
  let state, toolContextMock, warn;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    state = createAtlasToolsState();
    toolContextMock = createToolContextMock(state);
    fetchPatrol.mockImplementation((id) => async () => {
      state = { ...state, data: { ...state.data, patrolStore: { [id]: scheduledPatrol } } };
      toolContextMock.setState(state);
    });
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('loads the patrol, opens it, pins its track and fits the map to it', async () => {
    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Opened patrol ${scheduledPatrol.id}, pinned its track, which shows once it begins, `
      + 'and fitted the map to it.');
    expect(toolContextMock.environment.navigate).toHaveBeenCalledWith(`/patrols/${scheduledPatrol.id}`, undefined, undefined);
    expect(toolContextMock.store.getActions())
      .toContainEqual(updatePatrolTrackState({ pinned: [scheduledPatrol.id], visible: [] }));
    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith(START_POINT, undefined, { isFlight: true });
  });

  test('centres the map on the lnglat of a record link instead of fitting it', async () => {
    await openPatrol({ id: scheduledPatrol.id, lnglat: [35, -2] }, toolContextMock.context);

    expect(toolContextMock.environment.jumpToLocation).toHaveBeenCalledWith([35, -2], RECORD_LINK_ZOOM, { isFlight: true });
  });

  test('refuses, without opening anything, a patrol that cannot be loaded', async () => {
    fetchPatrol.mockImplementation(() => async () => {
      throw Object.assign(new Error('Not found'), { response: { status: 404 } });
    });

    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result.content[0].text).toBe(`Nothing changed: patrol ${scheduledPatrol.id} could not be loaded (404).`);
    expect(toolContextMock.environment.navigate).not.toHaveBeenCalled();
  });

  test('refuses a user who may not read patrols', async () => {
    toolContextMock.environment.canReadPatrols = false;

    const result = await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.REFUSED);
    expect(fetchPatrol).not.toHaveBeenCalled();
  });

  test('neither pins nor moves anything while the user is asked about unsaved edits', async () => {
    toolContextMock.environment.isNavigationBlocked = true;

    await openPatrol({ id: scheduledPatrol.id }, toolContextMock.context);

    expect(toolContextMock.store.getActions())
      .not.toContainEqual(expect.objectContaining({ type: updatePatrolTrackState().type }));
    expect(toolContextMock.environment.jumpToLocation).not.toHaveBeenCalled();
  });
});
