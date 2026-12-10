import patrolTypes, { dogPatrol, theDonPatrol } from '../../../../__test-helpers/fixtures/patrol-types';
import { setDisplayTimeZone } from '../../../../utils/datetime';

import buildLegDraft from './';

describe('SideBar - PatrolsManager - utils - buildLegDraft', () => {
  afterEach(() => {
    setDisplayTimeZone(null);
  });

  test('builds an empty draft when there is no leg', () => {
    expect(buildLegDraft()).toEqual({
      assets: [],
      endDate: '--',
      endLocation: null,
      endTime: '',
      isAutoEnd: false,
      isAutoStart: false,
      patrolType: null,
      startDate: '--',
      startLocation: null,
      startTime: '',
      team: null,
      teamLead: null,
      teamMembers: [],
      typeDetails: {},
      universalDetails: {},
    });
  });

  test('takes the times a leg actually ran and marks them as automatic', () => {
    const draft = buildLegDraft({
      time_range: {
        end_time: new Date(2026, 3, 13, 17, 45).toISOString(),
        start_time: new Date(2026, 3, 13, 8, 30).toISOString(),
      },
    });

    expect(draft.endDate).toBe('2026-04-13');
    expect(draft.endTime).toBe('17:45');
    expect(draft.isAutoEnd).toBe(true);
    expect(draft.startDate).toBe('2026-04-13');
    expect(draft.startTime).toBe('08:30');
    expect(draft.isAutoStart).toBe(true);
  });

  test('falls back to the scheduled times of a leg and does not mark them as automatic', () => {
    const draft = buildLegDraft({
      scheduled_end: new Date(2026, 3, 14, 17, 45).toISOString(),
      scheduled_start: new Date(2026, 3, 14, 8, 30).toISOString(),
      time_range: { end_time: null, start_time: null },
    });

    expect(draft.endDate).toBe('2026-04-14');
    expect(draft.isAutoEnd).toBe(false);
    expect(draft.startDate).toBe('2026-04-14');
    expect(draft.isAutoStart).toBe(false);
  });

  test('takes the leader of a leg as its team lead', () => {
    const leader = { id: 'leader-1', name: 'Alex' };

    expect(buildLegDraft({ leader }).teamLead).toBe(leader);
  });

  test('takes the patrol type of a leg', () => {
    expect(buildLegDraft({ patrol_type: dogPatrol.value }, patrolTypes)).toHaveProperty('patrolType', dogPatrol);
  });

  test('takes the patrol type of a leg that holds it by id', () => {
    expect(buildLegDraft({ patrol_type: dogPatrol.id }, patrolTypes)).toHaveProperty('patrolType', dogPatrol);
  });

  test('rebuilds the patrol type of a leg from the leg itself when the site does not serve it', () => {
    const patrolSegment = { icon_id: 'retired-patrol-icon', patrol_type: 'a_retired_patrol_type', priority: 300 };

    expect(buildLegDraft(patrolSegment, patrolTypes)).toHaveProperty('patrolType', {
      default_priority: 300,
      display: 'A Retired Patrol Type',
      icon_id: 'retired-patrol-icon',
      id: 'a_retired_patrol_type',
      value: 'a_retired_patrol_type',
    });
  });

  test('takes the patrol type of a leg that is no longer active', () => {
    expect(buildLegDraft({ patrol_type: theDonPatrol.value }, patrolTypes))
      .toHaveProperty('patrolType', theDonPatrol);
  });

  test('leaves the patrol type empty when a leg holds none', () => {
    expect(buildLegDraft({ patrol_type: null }, patrolTypes)).toHaveProperty('patrolType', null);
  });

  test('resolves the team, the members and the assets of a leg against the tenant\'s rosters', () => {
    const asset = { id: 'asset-1', name: 'Land Cruiser' };
    const member = { id: 'member-1', name: 'Nadia' };
    const team = { display: 'Alpha', id: 'team-1' };

    const draft = buildLegDraft(
      { assets: [asset.id], members: [member.id], team: team.id },
      patrolTypes,
      { assets: [asset], members: [member], teams: [team] }
    );

    expect(draft.assets).toEqual([asset]);
    expect(draft.team).toBe(team);
    expect(draft.teamMembers).toEqual([member]);
  });

  test('keeps the subjects of a leg that the tenant\'s rosters no longer offer', () => {
    const deactivatedAsset = { id: 'asset-2', name: 'Retired Cruiser' };
    const deactivatedMember = { id: 'member-2', name: 'Kofi' };
    const member = { id: 'member-1', name: 'Nadia' };

    const draft = buildLegDraft(
      { assets: [deactivatedAsset.id], members: [member.id, deactivatedMember.id] },
      patrolTypes,
      { assets: [], members: [member], teams: [] },
      { [deactivatedAsset.id]: deactivatedAsset, [deactivatedMember.id]: deactivatedMember }
    );

    expect(draft.assets).toEqual([deactivatedAsset]);
    expect(draft.teamMembers).toEqual([member, deactivatedMember]);
  });

  test('takes the universal and the patrol type fields a leg carries', () => {
    const draft = buildLegDraft({ segment_details: { objective: 'Snare sweep' }, type_details: { breed: 'malinois' } });

    expect(draft.typeDetails).toEqual({ breed: 'malinois' });
    expect(draft.universalDetails).toEqual({ objective: 'Snare sweep' });
  });

  test('takes the locations of a leg', () => {
    const draft = buildLegDraft({
      end_location: { latitude: 2, longitude: 3 },
      start_location: { latitude: 0, longitude: 1 },
    });

    expect(draft.endLocation).toEqual({ latitude: 2, longitude: 3 });
    expect(draft.startLocation).toEqual({ latitude: 0, longitude: 1 });
  });

  test('shows the times of a leg in the display time zone', () => {
    setDisplayTimeZone('America/Los_Angeles');

    const draft = buildLegDraft({
      time_range: { end_time: '2026-04-14T03:00:00Z', start_time: '2026-04-13T16:30:00Z' },
    });

    expect(draft.endDate).toBe('2026-04-13');
    expect(draft.endTime).toBe('20:00');
    expect(draft.startDate).toBe('2026-04-13');
    expect(draft.startTime).toBe('09:30');
  });
});
