import { addHours, addMinutes, subHours } from 'date-fns';
import omit from 'lodash/omit';

import {
  actualEndTimeForPatrol,
  actualEndTimeForPatrolSegment,
  actualStartTimeForPatrolSegment,
  buildPatrolEndUpdate,
  buildPatrolPauseUpdate,
  buildPatrolReopenUpdate,
  buildPatrolResumeUpdate,
  buildPatrolStartUpdate,
  calcColorThemeForPatrolState,
  calcTitleAndSubtitleForPatrol,
  calcPatrolSegmentState,
  calcPatrolState,
  canEditPatrolSegment,
  canEndPatrol,
  canPatrolTakeNewLegs,
  createNewPatrolForPatrolType,
  DELTA_FOR_OVERDUE,
  displayEndTimeForPatrol,
  displayEndTimeForPatrolSegment,
  displayNameForPatrolType,
  displayNumberForPatrolSegment,
  displayStartTimeForPatrol,
  displayStartTimeForPatrolSegment,
  displayTitleForPatrol,
  drawPatrolTrackConnectorLines,
  earliestStartAfterPatrolSegment,
  earliestStartForEditedPatrolSegment,
  effectiveEndTimeForPatrol,
  effectiveEndTimeForPatrolSegment,
  extractLegPatrolPoints,
  extractPausePatrolPoint,
  filterActivityItemsForPatrolSegment,
  finalizeCombinedPatrolPoints,
  formatPatrolStateTitleDate,
  getActivePatrolsForLeaderId,
  getBoundsForPatrol,
  getBoundsForPatrolSegment,
  getCancellationTimeForPatrol,
  getElapsedTimeForPatrol,
  getElapsedTimeForPatrolSegment,
  getIsMobilePatrol,
  getPatrolLocationCoordinates,
  getPatrolSegmentLocationCoordinates,
  getPatrolsForLeaderId,
  getPausedTimeForPatrol,
  getReportsForPatrol,
  getReportsForPatrolSegment,
  getTeamAndTrackingForPatrolSegment,
  getTrackedSubjectsForPatrolSegment,
  governingPatrolSegment,
  hasPatrolBegun,
  hasPatrolSegmentNotRun,
  iconIdForPatrolSegment,
  iconIdForPatrolType,
  iconTypeForPatrol,
  isPatrolPaused,
  isPatrolSegmentAPause,
  isPatrolStateUnderWay,
  isSegmentActive,
  latestEndBeforePatrolSegment,
  latestEndForEditedPatrolSegment,
  PATROL_MARKER_KINDS,
  PATROL_SAVE_ACTIONS,
  patrolHasGeoDataToDisplay,
  patrolHasTrackData,
  patrolStateAllowsTrackDisplay,
  patrolWithUpdateApplied,
  sortPatrolList,
} from './patrols';
import { COLOR_TOKENS } from './colors';
import { setDisplayTimeZone } from './datetime';
import { PATROL_UI_STATES } from '../constants';
import {
  newPatrol,
  readyToStartPatrol,
  scheduledPatrol,
  activePatrol,
  overduePatrol,
  donePatrol,
  cancelledPatrol,
  multiLegPatrol,
} from '../__test-helpers/fixtures/patrols';
import patrolTypes, { dogPatrol, routinePatrol } from '../__test-helpers/fixtures/patrol-types';
import store from '../store';
import { uploadPatrolFile } from '../ducks/patrols';

jest.mock('../store', () => ({ dispatch: jest.fn(), getState: jest.fn() }));

jest.mock('../ducks/patrols', () => ({
  ...jest.requireActual('../ducks/patrols'),
  addNoteToPatrol: jest.fn(),
  createPatrol: jest.fn(),
  updatePatrol: jest.fn(),
  uploadPatrolFile: jest.fn(),
}));

const { SCHEDULED, READY_TO_START, ACTIVE, PAUSED, START_OVERDUE, DONE, CANCELLED, INVALID } = PATROL_UI_STATES;

describe('Patrols utils', () => {
  beforeEach(() => {
    store.getState.mockReturnValue({
      data: {
        eventSchemas: { globalSchema: null },
        patrolStore: {},
        patrolTypes: [],
      },
    });
  });

  afterEach(() => {
    store.getState.mockReset();
  });


  describe('calcPatrolState', () => {
    test('returns scheduled for a patrol that has scheduled_start but no value in time_range properties', () => {
      expect(calcPatrolState(scheduledPatrol)).toBe(SCHEDULED);
    });

    test('returns ready to start for patrols with time range in the same current day but few hours previous current time', () => {
      expect(calcPatrolState(readyToStartPatrol)).toBe(READY_TO_START);
    });

    const patrolStartingIn = (minutes) => ({
      ...scheduledPatrol,
      patrol_segments: [{
        ...scheduledPatrol.patrol_segments[0],
        scheduled_start: addMinutes(new Date(), minutes).toISOString(),
        time_range: { start_time: null, end_time: null },
      }],
    });

    test('returns ready to start for a patrol starting within the ready to start window', () => {
      expect(calcPatrolState(patrolStartingIn(59))).toBe(READY_TO_START);
    });

    test('returns scheduled for a patrol starting past the ready to start window', () => {
      expect(calcPatrolState(patrolStartingIn(61))).toBe(SCHEDULED);
    });

    test('returns ready to start for patrols with scheduled start in the past, before overdue delta', () => {
      const now = new Date();
      readyToStartPatrol.patrol_segments[0].scheduled_start = addMinutes(now, DELTA_FOR_OVERDUE - 1);

      expect(calcPatrolState(readyToStartPatrol)).toBe(READY_TO_START);
    });

    test('returns active for patrols with time range between actual date', () => {
      expect(calcPatrolState(activePatrol)).toBe(ACTIVE);
    });

    test('returns paused when the leg the patrol is running is a pause', () => {
      const pausedPatrol = {
        ...activePatrol,
        patrol_segments: [{ ...activePatrol.patrol_segments[0], is_pause: true }],
      };

      expect(calcPatrolState(pausedPatrol)).toBe(PAUSED);
    });

    test('return overdue for patrols with overdue segment', () => {
      expect(calcPatrolState(overduePatrol)).toBe(START_OVERDUE);
    });

    test('return done for patrols with done as state', () => {
      expect(calcPatrolState(donePatrol)).toBe(DONE);
    });

    test('returns cancelled for patrols with cancelled as state', () => {
      expect(calcPatrolState(cancelledPatrol)).toBe(CANCELLED);
    });

    test('returns invalid for patrols without segments', () => {
      const patrolWithoutSegments = { ...newPatrol, ...{ patrol_segments: [] } };
      expect(calcPatrolState(patrolWithoutSegments)).toBe(INVALID);
    });

    test('returns active for a patrol whose running leg is followed by a leg planned ahead of time', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: null, start_time: subHours(new Date(), 2).toISOString() } },
          { scheduled_start: addHours(new Date(), 48).toISOString(), time_range: {} },
        ],
        state: 'open',
      };

      expect(calcPatrolState(patrol)).toBe(ACTIVE);
    });

    test('returns active for a patrol sitting in the gap between two of its legs', () => {
      const patrol = {
        patrol_segments: [
          {
            time_range: {
              end_time: subHours(new Date(), 2).toISOString(),
              start_time: subHours(new Date(), 4).toISOString(),
            },
          },
          { scheduled_start: addHours(new Date(), 48).toISOString(), time_range: {} },
        ],
        state: 'open',
      };

      expect(calcPatrolState(patrol)).toBe(ACTIVE);
    });

    test('returns done once the last leg of the patrol has ended', () => {
      const patrol = {
        patrol_segments: [
          {
            time_range: {
              end_time: subHours(new Date(), 4).toISOString(),
              start_time: subHours(new Date(), 6).toISOString(),
            },
          },
          {
            time_range: {
              end_time: subHours(new Date(), 1).toISOString(),
              start_time: subHours(new Date(), 3).toISOString(),
            },
          },
        ],
        state: 'open',
      };

      expect(calcPatrolState(patrol)).toBe(DONE);
    });

    test('reports a patrol that has not begun as overdue from its first leg', () => {
      const patrol = {
        patrol_segments: [
          { scheduled_start: subHours(new Date(), 2).toISOString(), time_range: {} },
          { scheduled_start: addHours(new Date(), 48).toISOString(), time_range: {} },
        ],
        state: 'open',
      };

      expect(calcPatrolState(patrol)).toBe(START_OVERDUE);
    });

    test('returns active for a multi-leg patrol whose earlier leg has ended but whose latest leg is still active', () => {
      expect(calcPatrolState(multiLegPatrol)).toBe(ACTIVE);
    });

    test('keeps returning done for a patrol the API calls done while a leg of it is still open', () => {
      const patrol = {
        patrol_segments: [
          {
            time_range: {
              end_time: subHours(new Date(), 2).toISOString(),
              start_time: subHours(new Date(), 4).toISOString(),
            },
          },
          { is_pause: true, time_range: { end_time: null, start_time: subHours(new Date(), 2).toISOString() } },
        ],
        state: 'done',
      };

      expect(calcPatrolState(patrol)).toBe(DONE);
    });
  });

  describe('hasPatrolBegun', () => {
    test('reports a patrol whose first leg has started as begun', () => {
      expect(hasPatrolBegun(activePatrol)).toBe(true);
    });

    test('does not report a patrol whose first leg is still to come as begun', () => {
      expect(hasPatrolBegun(scheduledPatrol)).toBe(false);
    });

    test('does not report a patrol only a later leg has started as begun', () => {
      const patrolStartedOnItsSecondLeg = {
        ...scheduledPatrol,
        patrol_segments: [
          scheduledPatrol.patrol_segments[0],
          { ...activePatrol.patrol_segments[0], id: 'second-leg' },
        ],
      };

      expect(hasPatrolBegun(patrolStartedOnItsSecondLeg)).toBe(false);
    });

    test('does not report a patrol without legs as begun', () => {
      expect(hasPatrolBegun({ ...newPatrol, patrol_segments: [] })).toBe(false);
    });
  });

  describe('governingPatrolSegment', () => {
    const runningLeg = { id: 'running', time_range: { end_time: null, start_time: '2026-04-13T08:00:00.000Z' } };
    const finishedLeg = {
      id: 'finished',
      time_range: { end_time: '2026-04-13T09:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' },
    };
    const plannedLeg = { id: 'planned', scheduled_start: '2026-04-20T08:00:00.000Z', time_range: {} };
    const laterPlannedLeg = { id: 'laterPlanned', scheduled_start: '2026-04-21T08:00:00.000Z', time_range: {} };

    test('is the leg that is running, even with a leg planned after it', () => {
      expect(governingPatrolSegment({ patrol_segments: [runningLeg, plannedLeg] })).toBe(runningLeg);
    });

    test('is the last leg that ran, not a leg planned after it', () => {
      expect(governingPatrolSegment({ patrol_segments: [finishedLeg, plannedLeg] })).toBe(finishedLeg);
    });

    test('is the first leg of a patrol that has not begun', () => {
      expect(governingPatrolSegment({ patrol_segments: [plannedLeg, laterPlannedLeg] })).toBe(plannedLeg);
    });

    test('is the only leg of a single legged patrol, whatever it is doing', () => {
      expect(governingPatrolSegment({ patrol_segments: [runningLeg] })).toBe(runningLeg);
      expect(governingPatrolSegment({ patrol_segments: [finishedLeg] })).toBe(finishedLeg);
      expect(governingPatrolSegment({ patrol_segments: [plannedLeg] })).toBe(plannedLeg);
    });

    test('is the most recent leg that runs when legs overlap', () => {
      const otherRunningLeg = {
        id: 'otherRunning',
        time_range: { end_time: null, start_time: '2026-04-13T08:30:00.000Z' },
      };

      expect(governingPatrolSegment({ patrol_segments: [runningLeg, otherRunningLeg] })).toBe(otherRunningLeg);
    });

    test('is null for a patrol without legs', () => {
      expect(governingPatrolSegment({ patrol_segments: [] })).toBeNull();
      expect(governingPatrolSegment({})).toBeNull();
    });
  });

  describe('buildPatrolEndUpdate', () => {
    const NOW = '2026-04-13T12:00:00.000Z';

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date(NOW));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('ends the patrol by stamping the last leg end time', () => {
      const update = buildPatrolEndUpdate(multiLegPatrol);

      expect(update.state).toBe('done');
      expect(update.patrol_segments.at(-1).time_range.end_time).toBe(NOW);
    });

    test('leaves out a leg that already carries an end of its own', () => {
      const update = buildPatrolEndUpdate(multiLegPatrol);

      expect(update.patrol_segments).toHaveLength(1);
      expect(update.patrol_segments[0].id).toBe(multiLegPatrol.patrol_segments.at(-1).id);
    });

    test('names the legs it closes and says only what it changes about them', () => {
      const update = buildPatrolEndUpdate(multiLegPatrol);

      expect(Object.keys(update.patrol_segments[0])).toEqual(['id', 'time_range']);
    });

    test('closes a leg that never began, holding the times it was given as its plan', () => {
      const runningLeg = { id: 'leg-1', time_range: { end_time: null, start_time: '2026-04-13T08:00:00.000Z' } };
      const plannedLeg = {
        id: 'leg-2',
        time_range: { end_time: '2026-04-20T17:00:00.000Z', start_time: '2026-04-20T08:00:00.000Z' },
      };

      const update = buildPatrolEndUpdate({ patrol_segments: [runningLeg, plannedLeg] });

      expect(update.patrol_segments).toHaveLength(2);
      expect(update.patrol_segments[0].time_range.end_time).toBe(NOW);
      expect(update.patrol_segments[1]).toEqual(expect.objectContaining({
        scheduled_end: '2026-04-20T17:00:00.000Z',
        scheduled_start: '2026-04-20T08:00:00.000Z',
        time_range: { end_time: NOW, start_time: null },
      }));
    });

    test('cuts short a leg whose end was still ahead', () => {
      const runningLeg = {
        id: 'leg-1',
        time_range: { end_time: '2026-04-20T08:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' },
      };

      expect(buildPatrolEndUpdate({ patrol_segments: [runningLeg] }).patrol_segments[0].time_range.end_time)
        .toBe(NOW);
    });

    test('closes the leg of a patrol that never began, keeping the schedule it carried', () => {
      const plannedLeg = { id: 'leg-1', scheduled_start: '2026-04-20T08:00:00.000Z', time_range: {} };

      const update = buildPatrolEndUpdate({ patrol_segments: [plannedLeg] });

      expect(update.state).toBe('done');
      expect(update.patrol_segments[0].scheduled_start).toBe('2026-04-20T08:00:00.000Z');
      expect(update.patrol_segments[0].time_range).toEqual({ end_time: NOW, start_time: null });
    });

    test('names no leg at all when every leg already carries an end', () => {
      const endedLeg = {
        id: 'leg-1',
        time_range: { end_time: '2026-04-13T09:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' },
      };

      expect(buildPatrolEndUpdate({ patrol_segments: [endedLeg] })).toEqual({ state: 'done' });
    });
  });

  describe('buildPatrolReopenUpdate', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    test('gives a leg that follows another back the start it was closed with', () => {
      const closingEndTime = new Date(2026, 3, 13, 12, 0).toISOString();
      const plannedStart = new Date(2026, 3, 13, 18, 0).toISOString();
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: closingEndTime, start_time: new Date(2026, 3, 13, 8, 0).toISOString() } },
          { scheduled_start: plannedStart, time_range: { end_time: closingEndTime, start_time: null } },
        ],
        state: 'done',
      };

      const update = buildPatrolReopenUpdate(patrol);

      expect(update.patrol_segments[1].time_range.start_time).toBe(plannedStart);
      expect(update.patrol_segments[1].scheduled_start).toBeNull();
    });

    test('leaves the scheduled start of a first leg alone, since starting the patrol fulfils it', () => {
      const closingEndTime = new Date(2026, 3, 13, 12, 0).toISOString();
      const plannedStart = new Date(2026, 3, 13, 18, 0).toISOString();
      const patrol = {
        patrol_segments: [{ scheduled_start: plannedStart, time_range: { end_time: closingEndTime, start_time: null } }],
        state: 'done',
      };

      const update = buildPatrolReopenUpdate(patrol);

      expect(update.patrol_segments[0]).not.toHaveProperty('scheduled_start');
      expect(update.patrol_segments[0].time_range.start_time).toBeNull();
    });

    test('opens the patrol back up and clears the end its last leg was closed with', () => {
      const endedPatrol = patrolWithUpdateApplied(multiLegPatrol, buildPatrolEndUpdate(multiLegPatrol));

      const update = buildPatrolReopenUpdate(endedPatrol);

      expect(update.state).toBe('open');
      expect(update.patrol_segments.at(-1).time_range.end_time).toBeNull();
    });

    test('gives a cancelled patrol its legs back untouched, since cancelling never took them', () => {
      const patrol = {
        state: 'cancelled',
        patrol_segments: [{ scheduled_start: '2026-04-13T10:00:00.000Z', time_range: { start_time: null, end_time: null } }],
      };

      expect(buildPatrolReopenUpdate(patrol)).toEqual({ state: 'open' });
    });

    test('keeps the end a cancelled patrol was still planning to reach', () => {
      const patrol = {
        state: 'cancelled',
        patrol_segments: [{ time_range: { end_time: addHours(new Date(), 5).toISOString(), start_time: '2026-04-13T10:00:00.000Z' } }],
      };

      expect(buildPatrolReopenUpdate(patrol).patrol_segments).toBeUndefined();
    });

    test('leaves out an earlier leg that ended before the patrol was closed', () => {
      const endedPatrol = patrolWithUpdateApplied(multiLegPatrol, buildPatrolEndUpdate(multiLegPatrol));

      const update = buildPatrolReopenUpdate(endedPatrol);

      expect(update.patrol_segments).toHaveLength(1);
      expect(update.patrol_segments[0].id).toBe(multiLegPatrol.patrol_segments.at(-1).id);
    });

    test('reopens every leg the patrol end closed at once, not the last one alone', () => {
      const closedAt = '2026-04-13T12:00:00.000Z';
      const endedLeg = {
        id: 'leg-1',
        time_range: { end_time: '2026-04-13T09:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' },
      };
      const closedRunningLeg = { id: 'leg-2', time_range: { end_time: closedAt, start_time: '2026-04-13T09:00:00.000Z' } };
      const closedPlannedLeg = { id: 'leg-3', time_range: { end_time: closedAt, start_time: null } };

      const update = buildPatrolReopenUpdate({
        patrol_segments: [endedLeg, closedRunningLeg, closedPlannedLeg],
        state: 'done',
      });

      expect(update.patrol_segments.map((patrolSegment) => patrolSegment.id)).toEqual(['leg-2', 'leg-3']);
      expect(update.patrol_segments[0].time_range.end_time).toBeNull();
      expect(update.patrol_segments[1].time_range.end_time).toBeNull();
    });

    test('reopens the legs closed at the latest end, not at the last leg own end', () => {
      const overlappingLeg = {
        id: 'leg-1',
        time_range: { end_time: '2026-04-13T11:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' },
      };
      const legEndedEarlier = {
        id: 'leg-2',
        time_range: { end_time: '2026-04-13T10:30:00.000Z', start_time: '2026-04-13T10:00:00.000Z' },
      };

      const update = buildPatrolReopenUpdate({ patrol_segments: [overlappingLeg, legEndedEarlier], state: 'done' });

      expect(update.patrol_segments.map((patrolSegment) => patrolSegment.id)).toEqual(['leg-1']);
    });

    test('names no leg at all when the patrol carries no end to clear', () => {
      const runningLeg = { id: 'leg-1', time_range: { end_time: null, start_time: '2026-04-13T08:00:00.000Z' } };

      expect(buildPatrolReopenUpdate({ patrol_segments: [runningLeg], state: 'done' })).toEqual({ state: 'open' });
    });

    test('ends and reopens a patrol back into the legs it started with', () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-04-13T12:00:00.000Z'));

      const patrol = {
        patrol_segments: [
          { id: 'leg-1', time_range: { end_time: null, start_time: '2026-04-13T08:00:00.000Z' } },
          { id: 'leg-2', scheduled_end: null, scheduled_start: null, time_range: { end_time: null, start_time: null } },
        ],
        state: 'open',
      };

      const endedPatrol = patrolWithUpdateApplied(patrol, buildPatrolEndUpdate(patrol));
      const update = buildPatrolReopenUpdate(endedPatrol);

      expect(update.state).toBe('open');
      expect(patrolWithUpdateApplied(endedPatrol, update).patrol_segments
        .map((patrolSegment) => patrolSegment.time_range))
        .toEqual([{ end_time: null, start_time: '2026-04-13T08:00:00.000Z' }, { end_time: null, start_time: null }]);
    });
  });

  describe('buildPatrolPauseUpdate and buildPatrolResumeUpdate', () => {
    const runningLeg = {
      assets: ['asset-1'],
      events: [{ id: 'event-1' }],
      id: 'leg-1',
      is_pause: false,
      leader: { id: 'leader-1' },
      members: ['leader-1', 'member-1'],
      patrol_type: 'routine_patrol',
      segment_details: { objective: 'Sweep the fence line' },
      time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      type_details: { armed: 'yes' },
      updates: [{ time: '2022-06-15T10:00:00.000Z' }],
    };
    const patrol = { patrol_segments: [runningLeg] };

    test('closes the leg under way and opens a pause carrying its plan', () => {
      const { patrol_segments: [closedLeg, pause] } = buildPatrolPauseUpdate(patrol);

      expect(closedLeg.id).toBe('leg-1');
      expect(closedLeg.time_range.end_time).toBe(pause.time_range.start_time);
      expect(pause.is_pause).toBe(true);
      expect(pause.time_range.end_time).toBeNull();
      expect(pause).toMatchObject({
        assets: ['asset-1'],
        leader: { id: 'leader-1' },
        members: ['leader-1', 'member-1'],
        patrol_type: 'routine_patrol',
        segment_details: { objective: 'Sweep the fence line' },
        type_details: { armed: 'yes' },
      });
    });

    test('keeps the lead off the team members of the copy when the leg it copies leaves them off', () => {
      const patrolWithLeadOffTheTeam = { patrol_segments: [{ ...runningLeg, members: ['member-1'] }] };

      const { patrol_segments: [, pause] } = buildPatrolPauseUpdate(patrolWithLeadOffTheTeam);

      expect(pause.leader).toEqual({ id: 'leader-1' });
      expect(pause.members).toEqual(['member-1']);
    });

    test('sends no team members for the copy when the leg it copies has none', () => {
      const patrolWithNoTeamMembers = { patrol_segments: [omit(runningLeg, ['members'])] };

      const { patrol_segments: [, pause] } = buildPatrolPauseUpdate(patrolWithNoTeamMembers);

      expect(pause).not.toHaveProperty('members');
    });

    test('leaves the identity and the history of the leg it copies behind', () => {
      const { patrol_segments: [, pause] } = buildPatrolPauseUpdate(patrol);

      expect(pause).not.toHaveProperty('id');
      expect(pause).not.toHaveProperty('events');
      expect(pause).not.toHaveProperty('updates');
    });

    test('leaves the places the leg it copies was planned around behind', () => {
      const placedPatrol = {
        patrol_segments: [{
          ...runningLeg,
          end_location: { latitude: 0.23, longitude: 37.48 },
          icon_id: 'routine-patrol-icon',
          image_url: 'https://example.org/routine-patrol-icon.svg',
          start_location: { latitude: 0.22, longitude: 37.47 },
        }],
      };

      const { patrol_segments: [, pause] } = buildPatrolPauseUpdate(placedPatrol);

      expect(pause).not.toHaveProperty('start_location');
      expect(pause).not.toHaveProperty('end_location');
      expect(pause).not.toHaveProperty('icon_id');
      expect(pause).not.toHaveProperty('image_url');
    });

    test('resuming closes the pause and opens a leg carrying the same plan back', () => {
      const pausedPatrol = { patrol_segments: [{ ...runningLeg, id: 'pause-1', is_pause: true }] };

      const { patrol_segments: [closedPause, resumedLeg] } = buildPatrolResumeUpdate(pausedPatrol);

      expect(closedPause.time_range.end_time).toBe(resumedLeg.time_range.start_time);
      expect(resumedLeg.is_pause).toBe(false);
      expect(resumedLeg).toMatchObject({ patrol_type: 'routine_patrol', type_details: { armed: 'yes' } });
    });

    test('clears the schedule of the copy, which runs from the moment it is made', () => {
      const scheduledPatrol = {
        patrol_segments: [{ ...runningLeg, scheduled_end: '2022-06-15T18:00:00.000Z', scheduled_start: '2022-06-15T09:00:00.000Z' }],
      };

      const { patrol_segments: [, pause] } = buildPatrolPauseUpdate(scheduledPatrol);

      expect(pause.scheduled_end).toBeNull();
      expect(pause.scheduled_start).toBeNull();
    });

    describe('resuming a leg that plans its end', () => {
      const pausedPatrolPlanningEndAt = (scheduledEnd) => ({
        patrol_segments: [
          {
            ...runningLeg,
            scheduled_end: scheduledEnd,
            time_range: { end_time: subHours(new Date(), 1).toISOString(), start_time: '2022-06-15T10:00:00.000Z' },
          },
          {
            ...runningLeg,
            id: 'pause-1',
            is_pause: true,
            time_range: { end_time: null, start_time: subHours(new Date(), 1).toISOString() },
          },
        ],
      });

      test('gives the resumed leg back the planned end still ahead', () => {
        const scheduledEnd = addHours(new Date(), 2).toISOString();

        const { patrol_segments: [, resumedLeg] } = buildPatrolResumeUpdate(pausedPatrolPlanningEndAt(scheduledEnd));

        expect(resumedLeg.scheduled_end).toBe(scheduledEnd);
        expect(resumedLeg.time_range.end_time).toBeNull();
      });

      test('leaves the resumed leg without a planned end already passed', () => {
        const scheduledEnd = subHours(new Date(), 1).toISOString();

        const { patrol_segments: [, resumedLeg] } = buildPatrolResumeUpdate(pausedPatrolPlanningEndAt(scheduledEnd));

        expect(resumedLeg.scheduled_end).toBeNull();
      });
    });

    describe('pausing and resuming a leg that ends by itself', () => {
      test('makes the pause end when the leg would have', () => {
        const endTime = addHours(new Date(), 2).toISOString();
        const patrolEndingByItself = {
          patrol_segments: [{ ...runningLeg, time_range: { ...runningLeg.time_range, end_time: endTime } }],
        };

        const { patrol_segments: [closedLeg, pause] } = buildPatrolPauseUpdate(patrolEndingByItself);

        expect(closedLeg.time_range.end_time).toBe(pause.time_range.start_time);
        expect(pause.time_range.end_time).toBe(endTime);
      });

      test('gives the resumed leg back the end the pause took over', () => {
        const endTime = addHours(new Date(), 2).toISOString();
        const pausedPatrol = {
          patrol_segments: [{
            ...runningLeg,
            id: 'pause-1',
            is_pause: true,
            time_range: { end_time: endTime, start_time: subHours(new Date(), 1).toISOString() },
          }],
        };

        const { patrol_segments: [closedPause, resumedLeg] } = buildPatrolResumeUpdate(pausedPatrol);

        expect(closedPause.time_range.end_time).toBe(resumedLeg.time_range.start_time);
        expect(resumedLeg.time_range.end_time).toBe(endTime);
      });
    });

    test('has nothing to send when no leg is under way', () => {
      const endedPatrol = {
        patrol_segments: [{ time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } }],
      };

      expect(buildPatrolPauseUpdate(endedPatrol)).toBeNull();
      expect(buildPatrolResumeUpdate(endedPatrol)).toBeNull();
    });
  });

  describe('buildPatrolStartUpdate', () => {
    const NOW = '2026-04-13T12:00:00.000Z';

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date(NOW));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('starts the patrol by stamping the first leg start time and clearing its end time', () => {
      const update = buildPatrolStartUpdate(multiLegPatrol);

      expect(update.state).toBe('open');
      expect(update.patrol_segments[0].time_range)
        .toEqual(expect.objectContaining({ end_time: null, start_time: NOW }));
    });

    test('sends the first leg alone, since starting a patrol touches no other', () => {
      const update = buildPatrolStartUpdate(multiLegPatrol);

      expect(update.patrol_segments).toHaveLength(1);
      expect(update.patrol_segments[0].id).toBe(multiLegPatrol.patrol_segments[0].id);
    });

    test('keeps an end the leg is still planning to reach', () => {
      const endTime = addHours(new Date(), 5).toISOString();
      const patrol = {
        patrol_segments: [{ scheduled_start: addHours(new Date(), 1).toISOString(), time_range: { end_time: endTime } }],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments[0].time_range)
        .toEqual({ end_time: endTime, start_time: NOW });
    });

    test('drops the planned end a single leg started late has already passed', () => {
      const patrol = {
        patrol_segments: [{
          id: 'leg-1',
          scheduled_end: subHours(new Date(), 1).toISOString(),
          scheduled_start: subHours(new Date(), 3).toISOString(),
          time_range: { end_time: null, start_time: null },
        }],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments).toEqual([{
        id: 'leg-1',
        scheduled_end: null,
        time_range: { end_time: null, start_time: NOW },
      }]);
    });

    test('keeps the planned end a single leg has not reached yet', () => {
      const patrol = {
        patrol_segments: [{
          id: 'leg-1',
          scheduled_end: addHours(new Date(), 1).toISOString(),
          scheduled_start: subHours(new Date(), 1).toISOString(),
          time_range: { end_time: null, start_time: null },
        }],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments).toEqual([{
        id: 'leg-1',
        time_range: { end_time: null, start_time: NOW },
      }]);
    });

    test('ends the first leg where the next one begins when started before its planned end', () => {
      const nextStartTime = addHours(new Date(), 1).toISOString();
      const patrol = {
        patrol_segments: [
          {
            id: 'leg-1',
            scheduled_end: nextStartTime,
            scheduled_start: subHours(new Date(), 1).toISOString(),
            time_range: {},
          },
          { id: 'leg-2', time_range: { end_time: null, start_time: nextStartTime } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments).toEqual([{
        id: 'leg-1',
        time_range: { end_time: nextStartTime, start_time: NOW },
      }]);
    });

    test('runs the first leg to its plan when started in the gap after its planned end', () => {
      const scheduledEnd = subHours(new Date(), 1).toISOString();
      const scheduledStart = subHours(new Date(), 3).toISOString();
      const patrol = {
        patrol_segments: [
          { id: 'leg-1', scheduled_end: scheduledEnd, scheduled_start: scheduledStart, time_range: {} },
          { id: 'leg-2', time_range: { end_time: null, start_time: addHours(new Date(), 1).toISOString() } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments).toEqual([{
        id: 'leg-1',
        scheduled_end: null,
        scheduled_start: null,
        time_range: { end_time: scheduledEnd, start_time: scheduledStart },
      }]);
    });

    test('ends the first leg where it planned to rather than at the next one when there is a gap', () => {
      const scheduledEnd = addHours(new Date(), 1).toISOString();
      const patrol = {
        patrol_segments: [
          {
            id: 'leg-1',
            scheduled_end: scheduledEnd,
            scheduled_start: subHours(new Date(), 1).toISOString(),
            time_range: {},
          },
          { id: 'leg-2', time_range: { end_time: null, start_time: addHours(new Date(), 2).toISOString() } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments[0].time_range)
        .toEqual({ end_time: scheduledEnd, start_time: NOW });
    });

    test('ends the first leg where the next one begins when it has no planned end', () => {
      const nextStartTime = addHours(new Date(), 1).toISOString();
      const patrol = {
        patrol_segments: [
          { id: 'leg-1', scheduled_start: subHours(new Date(), 1).toISOString(), time_range: {} },
          { id: 'leg-2', time_range: { end_time: null, start_time: nextStartTime } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments[0].time_range)
        .toEqual({ end_time: nextStartTime, start_time: NOW });
    });

    test('ends a first leg run to a plan with no end where the next one began', () => {
      const nextStartTime = subHours(new Date(), 1).toISOString();
      const scheduledStart = subHours(new Date(), 3).toISOString();
      const patrol = {
        patrol_segments: [
          { id: 'leg-1', scheduled_start: scheduledStart, time_range: {} },
          { id: 'leg-2', time_range: { end_time: null, start_time: nextStartTime } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments[0].time_range)
        .toEqual({ end_time: nextStartTime, start_time: scheduledStart });
    });

    test('keeps an end the first leg ends itself at ahead of the next leg', () => {
      const endTime = addHours(new Date(), 1).toISOString();
      const patrol = {
        patrol_segments: [
          { id: 'leg-1', scheduled_start: subHours(new Date(), 1).toISOString(), time_range: { end_time: endTime } },
          { id: 'leg-2', time_range: { end_time: null, start_time: addHours(new Date(), 2).toISOString() } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments[0].time_range)
        .toEqual({ end_time: endTime, start_time: NOW });
    });

    test('leaves the first leg out of the end of a patrol the next leg took over', () => {
      const nextStartTime = addHours(new Date(), 1).toISOString();
      const patrol = {
        patrol_segments: [
          {
            id: 'leg-1',
            scheduled_end: nextStartTime,
            scheduled_start: subHours(new Date(), 1).toISOString(),
            time_range: {},
          },
          { id: 'leg-2', time_range: { end_time: null, start_time: nextStartTime } },
        ],
        state: 'open',
      };

      const startedPatrol = patrolWithUpdateApplied(patrol, buildPatrolStartUpdate(patrol));

      jest.setSystemTime(addHours(new Date(), 2));

      expect(buildPatrolEndUpdate(startedPatrol).patrol_segments.map((patrolSegment) => patrolSegment.id))
        .toEqual(['leg-2']);
    });

    test('runs the first leg to the plan it was given once a later leg has begun without it', () => {
      const scheduledStart = subHours(new Date(), 5).toISOString();
      const scheduledEnd = subHours(new Date(), 2).toISOString();
      const patrol = {
        patrol_segments: [
          { scheduled_end: scheduledEnd, scheduled_start: scheduledStart, time_range: {} },
          { time_range: { end_time: null, start_time: subHours(new Date(), 2).toISOString() } },
        ],
        state: 'open',
      };

      const update = buildPatrolStartUpdate(patrol);

      expect(update.patrol_segments[0]).toEqual(expect.objectContaining({
        scheduled_end: null,
        scheduled_start: null,
        time_range: { end_time: scheduledEnd, start_time: scheduledStart },
      }));
    });

    test('leaves a patrol started before its later legs beginning where the clock is', () => {
      const patrol = {
        patrol_segments: [
          { scheduled_start: subHours(new Date(), 5).toISOString(), time_range: {} },
          { time_range: { end_time: null, start_time: addHours(new Date(), 2).toISOString() } },
        ],
        state: 'open',
      };

      expect(buildPatrolStartUpdate(patrol).patrol_segments[0].time_range.start_time).toBe(NOW);
    });

    test('orders the legs of a patrol started late by their starts, first leg first', () => {
      const patrol = {
        patrol_segments: [
          { id: 'leg-1', scheduled_end: subHours(new Date(), 2).toISOString(), scheduled_start: subHours(new Date(), 5).toISOString(), time_range: {} },
          { id: 'leg-2', time_range: { end_time: null, start_time: subHours(new Date(), 2).toISOString() } },
        ],
        state: 'open',
      };

      const startedPatrol = patrolWithUpdateApplied(patrol, buildPatrolStartUpdate(patrol));
      const [firstLeg, secondLeg] = startedPatrol.patrol_segments;

      expect(new Date(firstLeg.time_range.start_time).getTime())
        .toBeLessThan(new Date(secondLeg.time_range.start_time).getTime());
      expect(calcPatrolState(startedPatrol)).toBe(ACTIVE);
      expect(calcPatrolSegmentState(startedPatrol, firstLeg)).toBe(DONE);
      expect(calcPatrolSegmentState(startedPatrol, secondLeg)).toBe(ACTIVE);
    });
  });

  describe('createNewPatrolForPatrolType', () => {
    const data = {
      location: {
        latitude: 0.20972935311753815,
        longitude: 37.414685045175275
      },
      reportedById: 'reportedById',
      time: new Date(2020, 1),
    };

    test('returns a new patrol from a type', () => {
      expect(createNewPatrolForPatrolType(patrolTypes[0], data)).toMatchObject({
        files: [],
        icon_id: 'suspicious_person_rep',
        is_collection: false,
        notes: [],
        patrol_segments: [{
          end_location: null,
          events: [],
          leader: null,
          patrol_type: 'The_Don_Patrol',
          priority: 0,
          scheduled_start: null,
          start_location: {
            latitude: 0.20972935311753815,
            longitude: 37.414685045175275,
          },
          time_range: {
            start_time: new Date(2020, 1),
            end_time: null,
          },
        }],
        priority: 0,
        title: null,
      });
    });

    test('returns a new patrol with automatic start off', () => {
      expect(createNewPatrolForPatrolType(patrolTypes[0], data, false)).toMatchObject({
        patrol_segments: [{
          patrol_type: 'The_Don_Patrol',
          scheduled_start: new Date(2020, 1),
          time_range: { start_time: null },
        }],
      });
    });
  });

  describe('sortPatrolList', () => {
    const withActivity = (patrol, lastActivityAt, legHistoryTime) => ({
      ...patrol,
      last_activity_at: lastActivityAt,
      patrol_segments: patrol.patrol_segments.map((patrolSegment) => ({
        ...patrolSegment,
        updates: patrolSegment.updates.map((update) => ({ ...update, time: legHistoryTime })),
      })),
    });

    test('groups the patrols by state in the order the feed lists them', () => {
      const unorderedPatrols = [
        donePatrol,
        scheduledPatrol,
        activePatrol,
        cancelledPatrol,
        overduePatrol,
        readyToStartPatrol,
      ];

      expect(sortPatrolList(unorderedPatrols).map(calcPatrolState))
        .toEqual([READY_TO_START, START_OVERDUE, ACTIVE, SCHEDULED, DONE, CANCELLED]);
    });

    test('lists the patrol with the latest activity first within its state, whatever its leg history says', () => {
      const staleDonePatrol = withActivity(donePatrol, '2023-06-18T22:12:24.207505+00:00', '2023-06-30T00:00:00.000Z');
      const recentDonePatrol = withActivity(donePatrol, '2023-06-18T20:00:00.000-07:00', '2023-01-01T00:00:00.000Z');

      expect(sortPatrolList([staleDonePatrol, recentDonePatrol])).toEqual([recentDonePatrol, staleDonePatrol]);
    });

    test('lists a patrol without a last activity time last within its state', () => {
      const recentDonePatrol = { ...donePatrol, last_activity_at: '2023-06-18T22:12:24.207505+00:00' };

      expect(sortPatrolList([donePatrol, recentDonePatrol])).toEqual([recentDonePatrol, donePatrol]);
    });
  });

  describe('getBoundsForPatrol', () => {
    const trackDataWithLine = (coordinates) => ({
      track: {
        type: 'FeatureCollection',
        features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: {} }],
      },
    });

    test('returns null when the patrol has no segments', () => {
      const patrol = { patrol_segments: [] };

      expect(getBoundsForPatrol(patrol, { startStopGeometries: null, trackData: null })).toBeNull();
    });

    test('returns null when there is no geo data to display', () => {
      const patrol = { patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }] };

      expect(getBoundsForPatrol(patrol, { startStopGeometries: null, trackData: null })).toBeNull();
    });

    test('includes the locations every leg was planned around', () => {
      const patrol = {
        patrol_segments: [{
          end_location: { latitude: 8, longitude: 8 },
          events: [],
          start_location: { latitude: -5, longitude: -5 },
          time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
        }],
      };

      const bounds = getBoundsForPatrol(
        patrol,
        { startStopGeometries: null, trackData: trackDataWithLine([[0, 0], [1, 1]]) }
      );

      expect(bounds).toEqual([-5, -5, 8, 8]);
    });

    test('frames a leg that tracked nothing by the locations it was planned around', () => {
      const patrol = {
        patrol_segments: [{
          end_location: { latitude: 8, longitude: 8 },
          events: [],
          start_location: { latitude: -5, longitude: -5 },
          time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
        }],
      };

      expect(getBoundsForPatrol(patrol, { startStopGeometries: null, trackData: null })).toEqual([-5, -5, 8, 8]);
    });

    test('includes the patrol start, stop and leg hand-over markers', () => {
      const patrol = {
        patrol_segments: [{
          events: [],
          time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
        }],
      };

      const bounds = getBoundsForPatrol(patrol, {
        startStopGeometries: {
          points: {
            type: 'FeatureCollection',
            features: [
              { type: 'Feature', geometry: { type: 'Point', coordinates: [-5, -5] }, properties: {} },
              { type: 'Feature', geometry: { type: 'Point', coordinates: [8, 8] }, properties: {} },
            ],
          },
        },
        trackData: trackDataWithLine([[0, 0], [1, 1]]),
      });

      expect(bounds).toEqual([-5, -5, 8, 8]);
    });

    test('combines the events of every leg', () => {
      const patrol = {
        patrol_segments: [
          {
            events: [{ geojson: { type: 'Feature', geometry: { type: 'Point', coordinates: [-10, -10] } } }],
            time_range: { end_time: '2022-06-15T09:00:00.000Z', start_time: '2022-06-15T08:00:00.000Z' },
          },
          {
            events: [{ geojson: { type: 'Feature', geometry: { type: 'Point', coordinates: [10, 10] } } }],
            time_range: { end_time: null, start_time: '2022-06-15T09:00:00.000Z' },
          },
        ],
      };

      const bounds = getBoundsForPatrol(patrol, {
        startStopGeometries: null,
        trackData: trackDataWithLine([[0, 0], [1, 1]]),
      });

      expect(bounds).toEqual([-10, -10, 10, 10]);
    });
  });

  describe('extractLegPatrolPoints', () => {
    test('returns null when the leg has neither an explicit location nor track data', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: null,
        time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      };

      expect(extractLegPatrolPoints(segment, null, null, null, true)).toBeNull();
    });

    test('uses the segment start_location for the start marker when set', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: { latitude: 1, longitude: 2 },
        time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      };

      const points = extractLegPatrolPoints(segment, null, null, null, true);

      expect(points.start_location.geometry.coordinates).toEqual([2, 1]);
      expect(points.start_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.START);
      expect(points.start_location.properties.isEstimated).toBe(false);
      expect(points.end_location).toBeNull();
    });

    test('does not compute an end marker while the leg is still active', () => {
      const segment = {
        end_location: { latitude: 3, longitude: 4 },
        icon_id: 'icon',
        start_location: { latitude: 1, longitude: 2 },
        time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' },
      };

      const points = extractLegPatrolPoints(segment, null, null, null, true);

      expect(points.end_location).toBeNull();
    });

    test('uses the segment end_location for the end marker once the leg is no longer active', () => {
      const segment = {
        end_location: { latitude: 3, longitude: 4 },
        icon_id: 'icon',
        start_location: { latitude: 1, longitude: 2 },
        time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' },
      };

      const points = extractLegPatrolPoints(segment, null, null, null, false);

      expect(points.end_location.geometry.coordinates).toEqual([4, 3]);
      expect(points.end_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.END);
      expect(points.end_location.properties.isEstimated).toBe(false);
    });

    test('infers the start marker from the earliest track point and uses its stroke', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: null,
        time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      };
      const legTrackData = {
        points: {
          features: [
            { geometry: { coordinates: [9, 9] }, properties: { stroke: '#123456', time: '2022-06-15T11:00:00.000Z' } },
            { geometry: { coordinates: [1, 1] }, properties: { time: '2022-06-15T10:00:00.000Z' } },
          ],
        },
      };

      const points = extractLegPatrolPoints(segment, null, legTrackData, null, true);

      expect(points.start_location.geometry.coordinates).toEqual([1, 1]);
      expect(points.start_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.START);
      expect(points.start_location.properties.isEstimated).toBe(false);
      expect(points.start_location.properties.stroke).toBe('#123456');
    });

    test('marks the inferred start marker as estimated when the earliest track point does not match the segment start time', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: null,
        time_range: { end_time: null, start_time: '2022-06-15T09:00:00.000Z' },
      };
      const legTrackData = {
        points: {
          features: [
            { geometry: { coordinates: [9, 9] }, properties: { time: '2022-06-15T11:00:00.000Z' } },
            { geometry: { coordinates: [1, 1] }, properties: { time: '2022-06-15T10:00:00.000Z' } },
          ],
        },
      };

      const points = extractLegPatrolPoints(segment, null, legTrackData, null, true);

      expect(points.start_location.properties.isEstimated).toBe(true);
    });

    test('infers the end marker from the latest track point once the leg is no longer active', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: null,
        time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' },
      };
      const legTrackData = {
        points: {
          features: [
            { geometry: { coordinates: [9, 9] }, properties: { time: '2022-06-15T11:00:00.000Z' } },
            { geometry: { coordinates: [1, 1] }, properties: { time: '2022-06-15T10:00:00.000Z' } },
          ],
        },
      };

      const points = extractLegPatrolPoints(segment, null, legTrackData, null, false);

      expect(points.end_location.geometry.coordinates).toEqual([9, 9]);
      expect(points.end_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.END);
      expect(points.end_location.properties.isEstimated).toBe(false);
    });

    test('uses a later raw track point instead of the trimmed data\'s own last point when it lines up closer to the segment end time', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: null,
        time_range: { end_time: '2022-06-15T11:50:00.000Z', start_time: '2022-06-15T10:00:00.000Z' },
      };
      const legTrackData = {
        indices: { until: 2 },
        points: {
          features: [
            { geometry: { coordinates: [9, 9] }, properties: { time: '2022-06-15T11:00:00.000Z' } },
            { geometry: { coordinates: [1, 1] }, properties: { time: '2022-06-15T10:00:00.000Z' } },
          ],
        },
      };
      const rawLegTrackData = {
        points: {
          features: [
            { geometry: { coordinates: [20, 20] }, properties: { time: '2022-06-15T12:30:00.000Z' } },
            { geometry: { coordinates: [15, 15] }, properties: { time: '2022-06-15T12:00:00.000Z' } },
            { geometry: { coordinates: [9, 9] }, properties: { time: '2022-06-15T11:00:00.000Z' } },
            { geometry: { coordinates: [1, 1] }, properties: { time: '2022-06-15T10:00:00.000Z' } },
          ],
        },
      };

      const points = extractLegPatrolPoints(segment, null, legTrackData, rawLegTrackData, false);

      expect(points.end_location.geometry.coordinates).toEqual([15, 15]);
      expect(points.end_location.properties.isEstimated).toBe(true);
    });

    test('falls back to the leader\'s last known stroke when the track has no stroke of its own', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: { latitude: 1, longitude: 2 },
        time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      };
      const leader = { last_position: { properties: { stroke: '#654321' } } };
      const legTrackData = { points: { features: [] } };

      const points = extractLegPatrolPoints(segment, leader, legTrackData, null, true);

      expect(points.start_location.properties.stroke).toBe('#654321');
    });

    test('falls back to the leader\'s additional rgb color when there is no other stroke source', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: { latitude: 1, longitude: 2 },
        time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      };
      const leader = { additional: { rgb: '10,20,30' } };
      const legTrackData = { points: { features: [] } };

      const points = extractLegPatrolPoints(segment, leader, legTrackData, null, true);

      expect(points.start_location.properties.stroke).toBe('rgb(10,20,30)');
    });

    test('falls back to the default stroke when no stroke source is available', () => {
      const segment = {
        end_location: null,
        icon_id: 'icon',
        start_location: { latitude: 1, longitude: 2 },
        time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' },
      };

      const points = extractLegPatrolPoints(segment, null, null, null, true);

      expect(points.start_location.properties.stroke).toBe(COLOR_TOKENS['ui-data-tracks-track-1']);
    });
  });

  describe('drawPatrolTrackConnectorLines', () => {
    const patrolPoint = (coordinates, properties = {}) => ({
      geometry: { coordinates, type: 'Point' },
      properties: { stroke: '#C87850', ...properties },
      type: 'Feature',
    });
    const trackDataWithPoints = (...coordinates) => ({
      points: { features: coordinates.map((coordinate) => patrolPoint(coordinate)), type: 'FeatureCollection' },
    });

    test('connects the pins the patrol was planned around to where its track reaches', () => {
      const patrolPoints = {
        end_location: patrolPoint([4, 4]),
        legMarkers: [],
        start_location: patrolPoint([0, 0]),
      };

      const lines = drawPatrolTrackConnectorLines(patrolPoints, trackDataWithPoints([3, 3], [1, 1]));

      expect(lines.features).toHaveLength(1);
      expect(lines.features[0].geometry.coordinates).toEqual([[[0, 0], [1, 1]], [[4, 4], [3, 3]]]);
      expect(lines.features[0].properties.stroke).toBe('#C87850');
    });

    test('leaves out a connector whose pin stands where the track already does', () => {
      const patrolPoints = { end_location: null, legMarkers: [], start_location: patrolPoint([1, 1]) };

      expect(drawPatrolTrackConnectorLines(patrolPoints, trackDataWithPoints([3, 3], [1, 1]))).toBeNull();
    });

    test('dashes across a pause, from where the patrol stopped to where it picked up', () => {
      const patrolPoints = {
        end_location: null,
        legMarkers: [
          patrolPoint([1, 1], { markerKind: PATROL_MARKER_KINDS.PAUSE }),
          patrolPoint([2, 2], { markerKind: PATROL_MARKER_KINDS.LEG }),
        ],
        start_location: null,
      };

      const lines = drawPatrolTrackConnectorLines(patrolPoints, null);

      expect(lines.features).toHaveLength(1);
      expect(lines.features[0].geometry.coordinates).toEqual([[[1, 1], [2, 2]]]);
      expect(lines.features[0].properties.stroke).toBe(COLOR_TOKENS['ui-patrol-status-paused']);
    });

    test('tells the dashes across a pause from the ones that reach the track of a patrol', () => {
      const patrolPoints = {
        end_location: null,
        legMarkers: [
          patrolPoint([1, 1], { markerKind: PATROL_MARKER_KINDS.PAUSE }),
          patrolPoint([2, 2], { markerKind: PATROL_MARKER_KINDS.LEG }),
        ],
        start_location: patrolPoint([0, 0]),
      };

      const lines = drawPatrolTrackConnectorLines(patrolPoints, trackDataWithPoints([3, 3], [0.5, 0.5]));

      expect(lines.features.map(({ properties }) => properties.stroke))
        .toEqual(['#C87850', COLOR_TOKENS['ui-patrol-status-paused']]);
    });

    test('dashes nothing across a pause the patrol has not picked up from', () => {
      const patrolPoints = {
        end_location: null,
        legMarkers: [patrolPoint([1, 1], { markerKind: PATROL_MARKER_KINDS.PAUSE })],
        start_location: null,
      };

      expect(drawPatrolTrackConnectorLines(patrolPoints, null)).toBeNull();
    });

    test('dashes nothing across a pause the leg after it left no mark of its own', () => {
      const patrolPoints = {
        end_location: null,
        legMarkers: [
          patrolPoint([1, 1], { markerKind: PATROL_MARKER_KINDS.PAUSE }),
          patrolPoint([3, 3], { markerKind: PATROL_MARKER_KINDS.PAUSE }),
        ],
        start_location: null,
      };

      expect(drawPatrolTrackConnectorLines(patrolPoints, null)).toBeNull();
    });

    test('draws nothing when there are no patrol points at all', () => {
      expect(drawPatrolTrackConnectorLines(null, trackDataWithPoints([1, 1]))).toBeNull();
    });
  });

  describe('extractPausePatrolPoint', () => {
    const previousLegEndPoint = {
      geometry: { coordinates: [1, 1], type: 'Point' },
      properties: { stroke: '#C87850', time: '2022-06-15T08:00:00.000Z' },
      type: 'Feature',
    };

    test('stands the pause where it was logged', () => {
      const patrolSegment = {
        is_pause: true,
        start_location: { latitude: 3, longitude: 2 },
        time_range: { start_time: '2022-06-15T10:00:00.000Z' },
      };

      const pausePoint = extractPausePatrolPoint(patrolSegment, previousLegEndPoint);

      expect(pausePoint.geometry.coordinates).toEqual([2, 3]);
      expect(pausePoint.properties).toEqual({ stroke: '#C87850', time: '2022-06-15T10:00:00.000Z' });
    });

    test('stands the pause where the leg before it ended when it was logged nowhere', () => {
      const patrolSegment = { is_pause: true, time_range: { start_time: '2022-06-15T10:00:00.000Z' } };

      expect(extractPausePatrolPoint(patrolSegment, previousLegEndPoint).geometry.coordinates).toEqual([1, 1]);
    });

    test('keeps the pause at its own time when it stands where the leg before it ended', () => {
      const patrolSegment = { is_pause: true, time_range: { start_time: '2022-06-15T10:00:00.000Z' } };

      expect(extractPausePatrolPoint(patrolSegment, previousLegEndPoint).properties)
        .toEqual({ stroke: '#C87850', time: '2022-06-15T10:00:00.000Z' });
    });

    test('stands the pause nowhere when neither it nor the leg before it was logged', () => {
      expect(extractPausePatrolPoint({ is_pause: true, time_range: {} }, null)).toBeNull();
    });

    test('takes the colour of its own leader when there is no leg before it to take one from', () => {
      const patrolSegment = {
        is_pause: true,
        leader: { additional: { rgb: '10,20,30' } },
        start_location: { latitude: 3, longitude: 2 },
        time_range: { start_time: '2022-06-15T10:00:00.000Z' },
      };

      expect(extractPausePatrolPoint(patrolSegment, null).properties.stroke).toBe('rgb(10,20,30)');
    });
  });

  describe('finalizeCombinedPatrolPoints', () => {
    const patrolDone = { patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }], state: 'done' };
    const patrolOpen = { patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }], state: 'open' };
    const startLocation = () => ({
      geometry: { coordinates: [1, 2], type: 'Point' },
      properties: { isEstimated: false, markerKind: PATROL_MARKER_KINDS.START },
      type: 'Feature',
    });

    test('folds an estimated end marker into the start marker when the patrol is done but has no end marker', () => {
      const result = finalizeCombinedPatrolPoints(patrolDone, { end_location: null, start_location: startLocation() });

      expect(result.end_location).toBeUndefined();
      expect(result.start_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.START_AND_END);
      expect(result.start_location.properties.isEstimated).toBe(true);
    });

    test('does not invent an end marker for a patrol that is not done', () => {
      const result = finalizeCombinedPatrolPoints(patrolOpen, { end_location: null, start_location: startLocation() });

      expect(result.end_location).toBeNull();
    });

    test('does not invent an end marker when the patrol is not allowed to estimate one', () => {
      const result = finalizeCombinedPatrolPoints(
        patrolDone,
        { end_location: null, start_location: startLocation() },
        false
      );

      expect(result.end_location).toBeNull();
      expect(result.start_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.START);
    });

    test('merges start and end into a single marker when they land on the same spot', () => {
      const endLocation = {
        geometry: { coordinates: [1, 2], type: 'Point' },
        properties: { isEstimated: false, markerKind: PATROL_MARKER_KINDS.END },
        type: 'Feature',
      };

      const result = finalizeCombinedPatrolPoints(patrolDone, { end_location: endLocation, start_location: startLocation() });

      expect(result.end_location).toBeUndefined();
      expect(result.start_location.properties.markerKind).toBe(PATROL_MARKER_KINDS.START_AND_END);
      expect(result.start_location.properties.isEstimated).toBe(false);
    });
  });

  describe('getPatrolLocationCoordinates', () => {
    const startStopGeometries = {
      points: {
        type: 'FeatureCollection',
        features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [37.472, 0.226] } }],
      },
    };

    test('returns the last patrol track coordinates when there is track data', () => {
      const patrolTrackData = {
        startStopGeometries,
        trackData: {
          points: {
            type: 'FeatureCollection',
            features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [37.482, 0.232] } }],
          },
        },
      };

      expect(getPatrolLocationCoordinates(patrolTrackData)).toEqual([37.482, 0.232]);
    });

    test('falls back to the first patrol marker when there is no track data', () => {
      expect(getPatrolLocationCoordinates({ startStopGeometries, trackData: null })).toEqual([37.472, 0.226]);
    });

    test('returns null when there is neither track data nor a start location', () => {
      expect(getPatrolLocationCoordinates({ trackData: null, startStopGeometries: null })).toBeNull();
      expect(getPatrolLocationCoordinates()).toBeNull();
    });
  });

  describe('getIsMobilePatrol', () => {
    test('returns true when the provenance is "mobile"', () => {
      expect(getIsMobilePatrol({ provenance: 'mobile' })).toBe(true);
    });

    test('returns false for any other provenance', () => {
      expect(getIsMobilePatrol({ provenance: 'web' })).toBe(false);
      expect(getIsMobilePatrol({ provenance: 'ER Mobile' })).toBe(false);
      expect(getIsMobilePatrol({ provenance: '' })).toBe(false);
    });

    test('returns false when the patrol has no provenance', () => {
      expect(getIsMobilePatrol({})).toBe(false);
      expect(getIsMobilePatrol(undefined)).toBe(false);
    });
  });

  describe('displayNameForPatrolType', () => {
    test('returns the display name for a type matched by value', () => {
      expect(displayNameForPatrolType(patrolTypes, routinePatrol.value)).toBe('Routine Patrol');
    });

    test('returns the display name for a type matched by id', () => {
      expect(displayNameForPatrolType(patrolTypes, dogPatrol.id)).toBe('Dog Patrol');
    });

    test('returns null when no type matches', () => {
      expect(displayNameForPatrolType(patrolTypes, 'unknown_type')).toBeNull();
    });

    test('returns null when there are no patrol types', () => {
      expect(displayNameForPatrolType(undefined, routinePatrol.value)).toBeNull();
    });
  });

  describe('iconIdForPatrolType', () => {
    test('returns the icon id for a matching type', () => {
      expect(iconIdForPatrolType(patrolTypes, dogPatrol.value)).toBe('dog-patrol-icon');
    });

    test('returns null when no type matches', () => {
      expect(iconIdForPatrolType(patrolTypes, 'unknown_type')).toBeNull();
    });
  });

  describe('iconIdForPatrolSegment', () => {
    test('uses the icon id from the matching patrol type over the segment\'s own icon id', () => {
      const segment = { patrol_type: routinePatrol.value, icon_id: 'segment-icon' };

      expect(iconIdForPatrolSegment(patrolTypes, segment)).toBe('routine-patrol-icon');
    });

    test('falls back to the segment\'s own icon id when no type matches', () => {
      const segment = { patrol_type: 'unknown_type', icon_id: 'segment-icon' };

      expect(iconIdForPatrolSegment(patrolTypes, segment)).toBe('segment-icon');
    });

    test('returns null when neither the type nor the segment has an icon id', () => {
      const segment = { patrol_type: 'unknown_type', icon_id: null };

      expect(iconIdForPatrolSegment(patrolTypes, segment)).toBeNull();
    });
  });

  describe('displayStartTimeForPatrolSegment', () => {
    test('returns the time_range start_time when set', () => {
      const segment = { scheduled_start: '2022-06-01T00:00:00.000Z', time_range: { start_time: '2022-06-15T10:00:00.000Z' } };

      expect(displayStartTimeForPatrolSegment(segment)).toEqual(new Date('2022-06-15T10:00:00.000Z'));
    });

    test('falls back to scheduled_start when there is no start_time', () => {
      const segment = { scheduled_start: '2022-06-01T00:00:00.000Z', time_range: {} };

      expect(displayStartTimeForPatrolSegment(segment)).toEqual(new Date('2022-06-01T00:00:00.000Z'));
    });

    test('returns null when neither start_time nor scheduled_start is set', () => {
      const segment = { time_range: {} };

      expect(displayStartTimeForPatrolSegment(segment)).toBeNull();
    });
  });

  describe('displayStartTimeForPatrol', () => {
    test('returns null when the patrol has no segments', () => {
      expect(displayStartTimeForPatrol({ patrol_segments: [] })).toBeNull();
    });

    test('uses the first segment\'s start time', () => {
      const patrol = { patrol_segments: [{ time_range: { start_time: '2022-06-15T10:00:00.000Z' } }] };

      expect(displayStartTimeForPatrol(patrol)).toEqual(new Date('2022-06-15T10:00:00.000Z'));
    });
  });

  describe('displayEndTimeForPatrolSegment', () => {
    test('returns the time_range end_time when set', () => {
      const segment = { scheduled_end: '2022-06-01T00:00:00.000Z', time_range: { end_time: '2022-06-15T11:00:00.000Z' } };

      expect(displayEndTimeForPatrolSegment(segment)).toEqual(new Date('2022-06-15T11:00:00.000Z'));
    });

    test('falls back to scheduled_end when there is no end_time', () => {
      const segment = { scheduled_end: '2022-06-01T00:00:00.000Z', time_range: {} };

      expect(displayEndTimeForPatrolSegment(segment)).toEqual(new Date('2022-06-01T00:00:00.000Z'));
    });

    test('returns null when neither end_time nor scheduled_end is set', () => {
      const segment = { time_range: {} };

      expect(displayEndTimeForPatrolSegment(segment)).toBeNull();
    });
  });

  describe('earliestStartAfterPatrolSegment', () => {
    test('returns the end of the leg', () => {
      const segment = {
        scheduled_end: '2022-06-20T00:00:00.000Z',
        time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-14T11:00:00.000Z' },
      };

      expect(earliestStartAfterPatrolSegment(segment)).toEqual(new Date('2022-06-15T11:00:00.000Z'));
    });

    test('falls back to the scheduled end of the leg', () => {
      const segment = { scheduled_end: '2022-06-20T00:00:00.000Z', time_range: { start_time: '2022-06-14T11:00:00.000Z' } };

      expect(earliestStartAfterPatrolSegment(segment)).toEqual(new Date('2022-06-20T00:00:00.000Z'));
    });

    test('falls back to the minute after the start of a leg that carries no end', () => {
      const segment = { time_range: { start_time: '2022-06-14T11:00:00.000Z' } };

      expect(earliestStartAfterPatrolSegment(segment)).toEqual(new Date('2022-06-14T11:01:00.000Z'));
    });

    test('falls back to the minute after the scheduled start of a leg that carries no end', () => {
      const segment = { scheduled_start: '2022-06-14T11:00:00.000Z', time_range: {} };

      expect(earliestStartAfterPatrolSegment(segment)).toEqual(new Date('2022-06-14T11:01:00.000Z'));
    });

    test('returns null for a leg with neither a start nor an end', () => {
      expect(earliestStartAfterPatrolSegment({ time_range: {} })).toBeNull();
    });

    test('raises an end carrying seconds to the next whole minute', () => {
      const segment = { time_range: { end_time: '2022-06-15T11:00:32.000Z', start_time: '2022-06-14T11:00:00.000Z' } };

      expect(earliestStartAfterPatrolSegment(segment)).toEqual(new Date('2022-06-15T11:01:00.000Z'));
    });

    test('raises an end carrying milliseconds alone to the next whole minute', () => {
      const segment = { time_range: { end_time: '2022-06-15T11:00:00.500Z', start_time: '2022-06-14T11:00:00.000Z' } };

      expect(earliestStartAfterPatrolSegment(segment)).toEqual(new Date('2022-06-15T11:01:00.000Z'));
    });

    test('falls back to the minute after a start carrying seconds', () => {
      expect(earliestStartAfterPatrolSegment({ scheduled_start: '2022-06-14T11:00:32.000Z', time_range: {} }))
        .toEqual(new Date('2022-06-14T11:01:00.000Z'));
    });
  });

  describe('latestEndBeforePatrolSegment', () => {
    test('returns the start of the leg', () => {
      const segment = {
        scheduled_start: '2022-06-10T00:00:00.000Z',
        time_range: { end_time: null, start_time: '2022-06-14T11:00:00.000Z' },
      };

      expect(latestEndBeforePatrolSegment(segment)).toEqual(new Date('2022-06-14T11:00:00.000Z'));
    });

    test('falls back to the scheduled start of the leg', () => {
      const segment = { scheduled_start: '2022-06-14T11:00:00.000Z', time_range: {} };

      expect(latestEndBeforePatrolSegment(segment)).toEqual(new Date('2022-06-14T11:00:00.000Z'));
    });

    test('returns null for a leg that has no start of any kind', () => {
      expect(latestEndBeforePatrolSegment({ time_range: {} })).toBeNull();
    });

    test('drops a start carrying seconds or milliseconds to the whole minute', () => {
      const withSeconds = { time_range: { end_time: null, start_time: '2022-06-14T11:00:32.000Z' } };
      const withMilliseconds = { time_range: { end_time: null, start_time: '2022-06-14T11:00:00.500Z' } };

      expect(latestEndBeforePatrolSegment(withSeconds)).toEqual(new Date('2022-06-14T11:00:00.000Z'));
      expect(latestEndBeforePatrolSegment(withMilliseconds)).toEqual(new Date('2022-06-14T11:00:00.000Z'));
    });
  });

  describe('earliestStartForEditedPatrolSegment', () => {
    const leg = { time_range: { end_time: null, start_time: '2022-06-14T11:00:00.000Z' } };

    test('takes the end of the leg before it', () => {
      const previousPatrolSegment = { time_range: { end_time: '2022-06-14T09:00:00.000Z', start_time: null } };

      expect(earliestStartForEditedPatrolSegment(leg, previousPatrolSegment))
        .toEqual(new Date('2022-06-14T09:00:00.000Z'));
    });

    test('leaves a leg with no leg before it unbounded', () => {
      expect(earliestStartForEditedPatrolSegment(leg, null)).toBeNull();
    });

    test('keeps the minute a leg starts on when a pause rounded the boundary past it', () => {
      const pausedLeg = { time_range: { end_time: null, start_time: '2022-06-14T11:00:47.512Z' } };
      const previousPatrolSegment = { time_range: { end_time: '2022-06-14T11:00:47.512Z', start_time: null } };

      expect(earliestStartForEditedPatrolSegment(pausedLeg, previousPatrolSegment))
        .toEqual(new Date('2022-06-14T11:00:00.000Z'));
    });

    test('keeps the start of a leg the leg before it already overlaps', () => {
      const previousPatrolSegment = { time_range: { end_time: '2022-06-14T14:00:00.000Z', start_time: null } };

      expect(earliestStartForEditedPatrolSegment(leg, previousPatrolSegment))
        .toEqual(new Date('2022-06-14T11:00:00.000Z'));
    });

    test('leaves a leg with no start of its own bounded by the leg before it', () => {
      const previousPatrolSegment = { time_range: { end_time: '2022-06-14T09:00:00.000Z', start_time: null } };

      expect(earliestStartForEditedPatrolSegment({ time_range: {} }, previousPatrolSegment))
        .toEqual(new Date('2022-06-14T09:00:00.000Z'));
    });
  });

  describe('latestEndForEditedPatrolSegment', () => {
    const leg = { time_range: { end_time: '2022-06-14T11:00:00.000Z', start_time: null } };

    test('takes the start of the leg after it', () => {
      const nextLeg = { time_range: { end_time: null, start_time: '2022-06-14T14:00:00.000Z' } };

      expect(latestEndForEditedPatrolSegment(leg, nextLeg)).toEqual(new Date('2022-06-14T14:00:00.000Z'));
    });

    test('leaves a leg with no leg after it unbounded', () => {
      expect(latestEndForEditedPatrolSegment(leg, null)).toBeNull();
    });

    test('keeps the end of a leg that already outlives the leg after it', () => {
      const nextLeg = { time_range: { end_time: null, start_time: '2022-06-14T09:00:00.000Z' } };

      expect(latestEndForEditedPatrolSegment(leg, nextLeg)).toEqual(new Date('2022-06-14T11:00:00.000Z'));
    });

    test('leaves a leg with no end of its own bounded by the leg after it', () => {
      const nextLeg = { time_range: { end_time: null, start_time: '2022-06-14T09:00:00.000Z' } };

      expect(latestEndForEditedPatrolSegment({ time_range: {} }, nextLeg))
        .toEqual(new Date('2022-06-14T09:00:00.000Z'));
    });
  });

  describe('canEditPatrolSegment', () => {
    test('allows a leg of a patrol created on the web, whatever state it is in', () => {
      expect(canEditPatrolSegment({ state: 'open' }, ACTIVE)).toBe(true);
      expect(canEditPatrolSegment({ provenance: '', state: 'open' }, SCHEDULED)).toBe(true);
    });

    test('allows a leg the mobile app is no longer running', () => {
      expect(canEditPatrolSegment({ provenance: 'mobile', state: 'done' }, DONE)).toBe(true);
      expect(canEditPatrolSegment({ provenance: 'mobile', state: 'cancelled' }, CANCELLED)).toBe(true);
    });

    test('refuses a leg the mobile app is still running', () => {
      expect(canEditPatrolSegment({ provenance: 'mobile', state: 'open' }, ACTIVE)).toBe(false);
      expect(canEditPatrolSegment({ provenance: 'mobile', state: 'open' }, PAUSED)).toBe(false);
    });
  });

  describe('canPatrolTakeNewLegs', () => {
    test('allows a patrol that is still open', () => {
      expect(canPatrolTakeNewLegs({ state: 'open' }, ACTIVE)).toBe(true);
    });

    test('refuses a patrol that is done or cancelled', () => {
      expect(canPatrolTakeNewLegs({ state: 'done' }, DONE)).toBe(false);
      expect(canPatrolTakeNewLegs({ state: 'cancelled' }, CANCELLED)).toBe(false);
    });

    test('refuses a patrol the API still calls open once its own legs are over', () => {
      expect(canPatrolTakeNewLegs({ state: 'open' }, DONE)).toBe(false);
    });

    test('refuses a patrol running from the mobile app', () => {
      expect(canPatrolTakeNewLegs({ provenance: 'mobile', state: 'open' }, ACTIVE)).toBe(false);
    });

    test('allows a patrol from the mobile app that is not running yet', () => {
      expect(canPatrolTakeNewLegs({ provenance: 'mobile', state: 'open' }, SCHEDULED)).toBe(true);
    });

    test('refuses a patrol from the mobile app that is under way on a pause', () => {
      expect(canPatrolTakeNewLegs({ provenance: 'mobile', state: 'open' }, PAUSED)).toBe(false);
    });
  });

  describe('isPatrolStateUnderWay', () => {
    test('counts a patrol running and a patrol paused as under way', () => {
      expect(isPatrolStateUnderWay(ACTIVE)).toBe(true);
      expect(isPatrolStateUnderWay(PAUSED)).toBe(true);
    });

    test('counts every other state as not under way', () => {
      [CANCELLED, DONE, INVALID, READY_TO_START, SCHEDULED, START_OVERDUE]
        .forEach((patrolState) => expect(isPatrolStateUnderWay(patrolState)).toBe(false));
    });
  });

  describe('canEndPatrol', () => {
    test('lets a patrol under way be ended, whether it is running or paused', () => {
      const runningLeg = { id: 'leg-1', time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } };

      expect(canEndPatrol({ patrol_segments: [runningLeg], state: 'open' })).toBe(true);
      expect(canEndPatrol({ patrol_segments: [{ ...runningLeg, is_pause: true }], state: 'open' })).toBe(true);
    });

    test('does not let a patrol that is over be ended again', () => {
      expect(canEndPatrol({ patrol_segments: [], state: 'done' })).toBe(false);
    });
  });

  describe('displayEndTimeForPatrol', () => {
    test('returns null when the patrol has no segments', () => {
      expect(displayEndTimeForPatrol({ patrol_segments: [] })).toBeNull();
    });

    test('uses the last segment\'s end time', () => {
      const patrol = { patrol_segments: [{ time_range: { end_time: '2022-06-15T11:00:00.000Z' } }] };

      expect(displayEndTimeForPatrol(patrol)).toEqual(new Date('2022-06-15T11:00:00.000Z'));
    });

    test('uses the last segment\'s end time for a multi-leg patrol, not the first', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: '2022-06-15T11:00:00.000Z' } },
          { time_range: { end_time: null } },
        ],
      };

      expect(displayEndTimeForPatrol(patrol)).toBeNull();
    });
  });

  describe('actualEndTimeForPatrol', () => {
    test('returns null when the patrol has no segments', () => {
      expect(actualEndTimeForPatrol({ patrol_segments: [] })).toBeNull();
    });

    test('returns null for a multi-leg patrol whose last leg is still ongoing, even though an earlier leg has ended', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } },
          { time_range: { end_time: null, start_time: '2022-06-15T11:00:00.000Z' } },
        ],
      };

      expect(actualEndTimeForPatrol(patrol)).toBeNull();
    });

    test('uses the last leg\'s end time for a multi-leg patrol that has fully ended', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } },
          { time_range: { end_time: '2022-06-15T12:00:00.000Z', start_time: '2022-06-15T11:00:00.000Z' } },
        ],
      };

      expect(actualEndTimeForPatrol(patrol)).toEqual(new Date('2022-06-15T12:00:00.000Z'));
    });
  });

  describe('getTeamAndTrackingForPatrolSegment', () => {
    const asset = { id: 'asset-a', name: 'Land Cruiser' };
    const member = { id: 'member-a', name: 'Ranger Nadia' };
    const team = { display: 'Bravo', id: 'team-a' };

    let teamAndTrackingOptions;
    beforeEach(() => {
      teamAndTrackingOptions = { assets: [asset], members: [member], teams: [team] };
    });

    test('resolves the team, members and assets the leg carries as ids', () => {
      const patrolSegment = {
        assets: [asset.id],
        leader: { id: 'leader-a' },
        members: [member.id],
        team: team.id,
      };

      expect(getTeamAndTrackingForPatrolSegment(patrolSegment, teamAndTrackingOptions)).toEqual({
        assets: [asset],
        members: [member],
        team,
      });
    });

    test('keeps the team, members and assets a leg carries empty when they are empty', () => {
      const patrolSegment = { assets: [], leader: { id: 'leader-a' }, members: [], team: null };

      expect(getTeamAndTrackingForPatrolSegment(patrolSegment, teamAndTrackingOptions))
        .toEqual({ assets: [], members: [], team: null });
    });

    test('lists a subject once however many times the leg carries it', () => {
      const patrolSegment = {
        assets: [asset.id, asset.id],
        leader: { id: member.id },
        members: [member.id, member.id],
        team: null,
      };

      expect(getTeamAndTrackingForPatrolSegment(patrolSegment, teamAndTrackingOptions)).toEqual({
        assets: [asset],
        members: [member],
        team: null,
      });
    });

    test('falls back to the subject store for an id the tenant\'s rosters no longer offer', () => {
      const deactivatedMember = { id: 'a-retired-member', name: 'Ranger Kofi' };
      const patrolSegment = { assets: [], leader: { id: 'leader-a' }, members: [deactivatedMember.id], team: null };

      expect(getTeamAndTrackingForPatrolSegment(
        patrolSegment,
        teamAndTrackingOptions,
        { [deactivatedMember.id]: deactivatedMember }
      )).toEqual({ assets: [], members: [deactivatedMember], team: null });
    });

    test('leaves out an id that is no longer on the tenant\'s rosters', () => {
      const patrolSegment = {
        assets: ['a-retired-asset'],
        leader: { id: 'leader-a' },
        members: [member.id, 'a-retired-member'],
        team: 'a-retired-team',
      };

      expect(getTeamAndTrackingForPatrolSegment(patrolSegment, teamAndTrackingOptions)).toEqual({
        assets: [],
        members: [member],
        team: null,
      });
    });

    test('reads a leg that carries none of the three as empty', () => {
      expect(getTeamAndTrackingForPatrolSegment({ leader: { id: 'leader-a' } }, teamAndTrackingOptions))
        .toEqual({ assets: [], members: [], team: null });
    });

    test('reads a leg as empty when the tenant\'s rosters have not been fetched', () => {
      expect(getTeamAndTrackingForPatrolSegment({ assets: ['asset-a'], members: ['member-a'], team: 'team-a' }))
        .toEqual({ assets: [], members: [], team: null });
    });
  });

  describe('getTrackedSubjectsForPatrolSegment', () => {
    const asset = { id: 'asset-a', name: 'Land Cruiser' };
    const leader = { id: 'leader-a', name: 'Ranger Amara' };
    const teamMember = { id: 'member-a', name: 'Ranger Nadia' };

    let teamAndTrackingOptions;
    beforeEach(() => {
      teamAndTrackingOptions = { assets: [asset], members: [leader, teamMember], teams: [] };
    });

    test('returns the leg\'s leader, team members and assets, the leader first', () => {
      expect(getTrackedSubjectsForPatrolSegment(
        { assets: [asset.id], leader, members: [teamMember.id] },
        teamAndTrackingOptions
      )).toEqual([leader, teamMember, asset]);
    });

    test('lists the leg\'s leader once when they are also one of its team members', () => {
      expect(getTrackedSubjectsForPatrolSegment(
        { assets: [], leader, members: [leader.id] },
        teamAndTrackingOptions
      )).toEqual([leader]);
    });

    test('returns an empty list for a leg that tracks nothing', () => {
      expect(getTrackedSubjectsForPatrolSegment({ assets: [], leader: null, members: [] }, teamAndTrackingOptions))
        .toEqual([]);
    });
  });

  describe('effectiveEndTimeForPatrol', () => {
    test('returns the end time of the last leg', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: '2022-06-15T13:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } }],
      };

      expect(effectiveEndTimeForPatrol(patrol)).toEqual(new Date('2022-06-15T13:00:00.000Z'));
    });

    test('falls back to the moment a cancelled patrol was cancelled', () => {
      expect(effectiveEndTimeForPatrol(cancelledPatrol)).toEqual(new Date('2022-01-18T22:42:04.843502+00:00'));
    });

    test('falls back to the moment a done patrol was marked done', () => {
      const patrol = {
        ...donePatrol,
        patrol_segments: [{
          ...donePatrol.patrol_segments[0],
          time_range: { ...donePatrol.patrol_segments[0].time_range, end_time: null },
        }],
      };

      expect(effectiveEndTimeForPatrol(patrol)).toEqual(new Date('2022-01-18T22:12:24.207505+00:00'));
    });

    test('falls back to the last state change of a finished patrol however it is worded', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }],
        state: 'cancelled',
        updates: [
          { message: 'Estado actualizado', time: '2022-06-15T13:00:00.000Z', type: 'update_patrol_state' },
          { message: 'Updated fields: State is open', time: '2022-06-15T10:00:00.000Z', type: 'update_patrol_state' },
        ],
      };

      expect(effectiveEndTimeForPatrol(patrol)).toEqual(new Date('2022-06-15T13:00:00.000Z'));
    });

    test('falls back to the start time of a finished patrol with nothing recording when it stopped', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }],
        state: 'cancelled',
        updates: [{ message: 'Patrol Added', time: '2022-06-15T09:00:00.000Z', type: 'add_patrol' }],
      };

      expect(effectiveEndTimeForPatrol(patrol)).toEqual(new Date('2022-06-15T10:00:00.000Z'));
    });

    test('returns null for a patrol that has not ended', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }],
      };

      expect(effectiveEndTimeForPatrol(patrol)).toBeNull();
    });

    test('ignores the state changes of a patrol that is still running', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }],
        state: 'open',
        updates: [
          { message: 'Updated fields: State is open', time: '2022-06-15T13:00:00.000Z', type: 'update_patrol_state' },
        ],
      };

      expect(effectiveEndTimeForPatrol(patrol)).toBeNull();
    });
  });

  describe('getCancellationTimeForPatrol', () => {
    test('returns the time of the most recent update that cancelled the patrol', () => {
      expect(getCancellationTimeForPatrol(cancelledPatrol))
        .toEqual(new Date('2022-01-18T22:42:04.843502+00:00'));
    });

    test('returns the time of the last state change however it is worded', () => {
      const patrol = {
        ...cancelledPatrol,
        updates: [{ message: 'Estado actualizado', time: '2022-01-19T10:00:00.000Z', type: 'update_patrol_state' }],
      };

      expect(getCancellationTimeForPatrol(patrol)).toEqual(new Date('2022-01-19T10:00:00.000Z'));
    });

    test('returns null for a patrol that is not cancelled', () => {
      expect(getCancellationTimeForPatrol({ ...cancelledPatrol, state: 'open' })).toBeNull();
    });

    test('returns null for a cancelled patrol without a state update recording it', () => {
      expect(getCancellationTimeForPatrol({ ...cancelledPatrol, updates: [] })).toBeNull();
    });

    test('returns the latest activity of a cancelled patrol listed without its history', () => {
      const patrol = { ...cancelledPatrol, last_activity_at: '2022-01-19T10:00:00.000Z', updates: undefined };

      expect(getCancellationTimeForPatrol(patrol)).toEqual(new Date('2022-01-19T10:00:00.000Z'));
    });

    test('prefers the recorded state change over the latest activity', () => {
      const patrol = { ...cancelledPatrol, last_activity_at: '2022-01-19T10:00:00.000Z' };

      expect(getCancellationTimeForPatrol(patrol)).toEqual(new Date('2022-01-18T22:42:04.843502+00:00'));
    });
  });

  describe('getElapsedTimeForPatrol', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    const HOUR = 60 * 60 * 1000;

    test('measures from the first leg\'s start time to the last leg\'s end time', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } },
          { time_range: { end_time: '2022-06-15T13:00:00.000Z', start_time: '2022-06-15T11:00:00.000Z' } },
        ],
      };

      expect(getElapsedTimeForPatrol(patrol)).toBe(3 * HOUR);
    });

    test('measures up to the given fallback end time while the patrol has not ended', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }],
      };

      expect(getElapsedTimeForPatrol(patrol, new Date('2022-06-15T12:00:00.000Z').getTime())).toBe(2 * HOUR);
    });

    test('measures an ongoing patrol up to now by default', () => {
      jest.useFakeTimers().setSystemTime(new Date('2022-06-15T12:00:00.000Z'));

      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } }],
      };

      expect(getElapsedTimeForPatrol(patrol)).toBe(2 * HOUR);
    });

    test('measures a cancelled patrol up to the moment it was cancelled, not the fallback end time', () => {
      const patrol = {
        ...cancelledPatrol,
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-01-18T21:42:04.843502+00:00' } }],
      };

      expect(getElapsedTimeForPatrol(patrol, new Date('2022-01-20T00:00:00.000Z').getTime())).toBe(HOUR);
    });

    test('stops measuring a finished patrol with nothing recording when it stopped', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: null, start_time: '2022-01-18T21:42:04.843502+00:00' } }],
        state: 'cancelled',
        updates: [],
      };

      expect(getElapsedTimeForPatrol(patrol, new Date('2022-01-20T00:00:00.000Z').getTime())).toBe(0);
    });

    test('returns zero for a patrol that has not started', () => {
      const patrol = { patrol_segments: [{ time_range: { end_time: null, start_time: null } }] };

      expect(getElapsedTimeForPatrol(patrol)).toBe(0);
    });

    test('returns zero for a patrol without legs', () => {
      expect(getElapsedTimeForPatrol({ patrol_segments: [] })).toBe(0);
    });

    test('never returns a negative elapsed time', () => {
      const patrol = {
        patrol_segments: [{ time_range: { end_time: '2022-06-15T09:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } }],
      };

      expect(getElapsedTimeForPatrol(patrol)).toBe(0);
    });
  });

  describe('isPatrolSegmentAPause', () => {
    test('recognizes a leg the API marks as a pause', () => {
      expect(isPatrolSegmentAPause({ is_pause: true })).toBe(true);
    });

    test('does not recognize a leg the API marks as patrolling', () => {
      expect(isPatrolSegmentAPause({ is_pause: false })).toBe(false);
    });

    test('does not recognize a leg served without the flag', () => {
      expect(isPatrolSegmentAPause({})).toBe(false);
    });
  });

  describe('displayNumberForPatrolSegment', () => {
    const patrolSegments = [{}, { is_pause: true }, {}, { is_pause: true }, {}];

    test('numbers the legs consecutively, skipping the pauses between them', () => {
      expect(patrolSegments.map((patrolSegment, index) => displayNumberForPatrolSegment(patrolSegments, index)))
        .toEqual([1, 1, 2, 2, 3]);
    });

    test('numbers a lone leg as the first one', () => {
      expect(displayNumberForPatrolSegment([{}], 0)).toBe(1);
    });
  });

  describe('isPatrolPaused', () => {
    const runningLeg = { time_range: { end_time: null, start_time: '2022-06-15T10:00:00.000Z' } };
    const endedLeg = { time_range: { end_time: '2022-06-15T10:00:00.000Z', start_time: '2022-06-15T09:00:00.000Z' } };

    test('is paused while the leg under way is a pause', () => {
      expect(isPatrolPaused({ patrol_segments: [endedLeg, { ...runningLeg, is_pause: true }] })).toBe(true);
    });

    test('is not paused while the leg under way is patrolling', () => {
      expect(isPatrolPaused({ patrol_segments: [endedLeg, runningLeg] })).toBe(false);
    });

    test('is not paused once a pause has ended', () => {
      expect(isPatrolPaused({ patrol_segments: [{ ...endedLeg, is_pause: true }] })).toBe(false);
    });

    test('is not paused once the patrol has been called off on an open pause', () => {
      expect(isPatrolPaused({
        patrol_segments: [endedLeg, { ...runningLeg, is_pause: true }],
        state: 'cancelled',
      })).toBe(false);
    });

    test('is not paused once the patrol has been closed on an open pause', () => {
      expect(isPatrolPaused({
        patrol_segments: [endedLeg, { ...runningLeg, is_pause: true }],
        state: 'done',
      })).toBe(false);
    });

    test('is not paused without a patrol', () => {
      expect(isPatrolPaused(undefined)).toBe(false);
    });
  });

  describe('getPausedTimeForPatrol', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    test('returns zero when no leg is a pause', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } },
          { time_range: { end_time: null, start_time: '2022-06-15T11:00:00.000Z' } },
        ],
      };

      expect(getPausedTimeForPatrol(patrol)).toBe(0);
    });

    test('sums the time the patrol spent on the legs marked as a pause', () => {
      const patrol = {
        patrol_segments: [
          { time_range: { end_time: '2022-06-15T11:00:00.000Z', start_time: '2022-06-15T10:00:00.000Z' } },
          {
            is_pause: true,
            time_range: { end_time: '2022-06-15T11:45:00.000Z', start_time: '2022-06-15T11:00:00.000Z' },
          },
          { time_range: { end_time: '2022-06-15T13:00:00.000Z', start_time: '2022-06-15T11:45:00.000Z' } },
        ],
      };

      expect(getPausedTimeForPatrol(patrol)).toBe(45 * 60 * 1000);
    });

    test('measures a pause a later leg took over from up to that leg\'s start, not up to now', () => {
      jest.useFakeTimers().setSystemTime(new Date('2022-06-15T15:00:00.000Z'));

      const patrol = {
        patrol_segments: [
          { is_pause: true, time_range: { end_time: null, start_time: '2022-06-15T11:00:00.000Z' } },
          { time_range: { end_time: null, start_time: '2022-06-15T12:00:00.000Z' } },
        ],
      };

      expect(getPausedTimeForPatrol(patrol)).toBe(60 * 60 * 1000);
    });

    test('measures a pause the patrol was called off on up to the cancellation, not up to now', () => {
      jest.useFakeTimers().setSystemTime(new Date('2022-06-15T15:00:00.000Z'));

      const patrol = {
        patrol_segments: [{ is_pause: true, time_range: { end_time: null, start_time: '2022-06-15T11:00:00.000Z' } }],
        state: 'cancelled',
        updates: [{ time: '2022-06-15T12:00:00.000Z', type: 'update_patrol_state' }],
      };

      expect(getPausedTimeForPatrol(patrol)).toBe(60 * 60 * 1000);
    });

    test('returns zero for a patrol without legs', () => {
      expect(getPausedTimeForPatrol({ patrol_segments: [] })).toBe(0);
    });
  });

  describe('iconTypeForPatrol', () => {
    test('returns the patrol-level icon_id when set', () => {
      const patrol = { icon_id: 'custom-icon', patrol_segments: [{ icon_id: 'first-leg-icon' }] };

      expect(iconTypeForPatrol(patrol)).toBe('custom-icon');
    });

    test('falls back to the last leg\'s icon_id for a multi-leg patrol, not the first', () => {
      const patrol = {
        patrol_segments: [
          { icon_id: 'first-leg-icon' },
          { icon_id: 'second-leg-icon' },
        ],
      };

      expect(iconTypeForPatrol(patrol)).toBe('second-leg-icon');
    });

    test('returns an empty string when there is no icon anywhere', () => {
      expect(iconTypeForPatrol({ patrol_segments: [{}] })).toBe('');
    });
  });

  describe('displayTitleForPatrol', () => {
    test('falls back to the last leg\'s patrol type name, not the first, when there is no title or leader name', () => {
      store.getState.mockReturnValue({ data: { patrolTypes: [dogPatrol, routinePatrol] } });

      const patrol = {
        title: null,
        patrol_segments: [
          { patrol_type: routinePatrol.value },
          { patrol_type: dogPatrol.value },
        ],
      };

      expect(displayTitleForPatrol(patrol, null)).toBe(dogPatrol.display);
    });
  });

  describe('getPatrolsForLeaderId', () => {
    test('matches the last leg\'s leader for a multi-leg patrol, not the first', () => {
      const patrol = {
        id: 'patrol-1',
        patrol_segments: [
          { leader: { id: 'leader-a' } },
          { leader: { id: 'leader-b' } },
        ],
      };
      store.getState.mockReturnValue({ data: { patrolStore: { 'patrol-1': patrol } } });

      expect(getPatrolsForLeaderId('leader-b')).toEqual([patrol]);
      expect(getPatrolsForLeaderId('leader-a')).toEqual([]);
    });
  });

  describe('getActivePatrolsForLeaderId', () => {
    test('matches the last leg\'s leader and requires the patrol to currently be active', () => {
      const activeLastLegPatrol = {
        ...activePatrol,
        id: 'patrol-active',
        patrol_segments: [
          { ...activePatrol.patrol_segments[0], leader: { id: 'leader-a' } },
          { ...activePatrol.patrol_segments[0], leader: { id: 'leader-b' } },
        ],
      };
      store.getState.mockReturnValue({ data: { patrolStore: { 'patrol-active': activeLastLegPatrol } } });

      expect(getActivePatrolsForLeaderId('leader-b')).toEqual([activeLastLegPatrol]);
      expect(getActivePatrolsForLeaderId('leader-a')).toEqual([]);
    });

    test('keeps a paused patrol, which is still under way', () => {
      const pausedPatrol = {
        ...activePatrol,
        id: 'patrol-paused',
        patrol_segments: [
          { ...activePatrol.patrol_segments[0], leader: { id: 'leader-a' } },
          { ...activePatrol.patrol_segments[0], is_pause: true, leader: { id: 'leader-a' } },
        ],
      };
      store.getState.mockReturnValue({ data: { patrolStore: { 'patrol-paused': pausedPatrol } } });

      expect(getActivePatrolsForLeaderId('leader-a')).toEqual([pausedPatrol]);
    });
  });

  describe('getReportsForPatrol', () => {
    const patrolWithLegEvents = (...eventsPerLeg) => ({
      ...multiLegPatrol,
      patrol_segments: multiLegPatrol.patrol_segments.map((leg, index) => ({ ...leg, events: eventsPerLeg[index] })),
    });

    test('collects the events of every leg in leg order', () => {
      const firstLegEvent = { id: 'event-1' };
      const secondLegEvent = { id: 'event-2' };

      expect(getReportsForPatrol(patrolWithLegEvents([firstLegEvent], [secondLegEvent])))
        .toEqual([firstLegEvent, secondLegEvent]);
    });

    test('skips the legs that carry no events', () => {
      const secondLegEvent = { id: 'event-2' };

      expect(getReportsForPatrol(patrolWithLegEvents(undefined, [secondLegEvent]))).toEqual([secondLegEvent]);
    });

    test('returns an empty list for a patrol without legs', () => {
      expect(getReportsForPatrol({ patrol_segments: [] })).toEqual([]);
    });

    test('returns an empty list without a patrol', () => {
      expect(getReportsForPatrol(undefined)).toEqual([]);
    });

    test('lists an event linked to more than one leg once', () => {
      const sharedEvent = { id: 'event-1' };
      const secondLegEvent = { id: 'event-2' };

      expect(getReportsForPatrol(patrolWithLegEvents([sharedEvent], [sharedEvent, secondLegEvent])))
        .toEqual([sharedEvent, secondLegEvent]);
    });

    test('takes the reported time of an event served without one from its geojson', () => {
      const event = { geojson: { properties: { datetime: '2026-09-04T13:20:00+00:00' } }, id: 'event-1' };

      expect(getReportsForPatrol(patrolWithLegEvents([event])))
        .toEqual([{ ...event, time: '2026-09-04T13:20:00+00:00' }]);
    });
  });

  describe('getReportsForPatrolSegment', () => {
    test('collects the events of the leg', () => {
      const firstEvent = { id: 'event-1' };
      const secondEvent = { id: 'event-2' };

      expect(getReportsForPatrolSegment({ events: [firstEvent, secondEvent] })).toEqual([firstEvent, secondEvent]);
    });

    test('lists an event repeated on the leg once', () => {
      const repeatedEvent = { id: 'event-1' };

      expect(getReportsForPatrolSegment({ events: [repeatedEvent, repeatedEvent] })).toEqual([repeatedEvent]);
    });

    test('returns an empty list for a leg without events', () => {
      expect(getReportsForPatrolSegment({})).toEqual([]);
    });

    test('takes the reported time of an event served without one from its geojson', () => {
      const event = { geojson: { properties: { datetime: '2026-09-04T13:20:00+00:00' } }, id: 'event-1' };

      expect(getReportsForPatrolSegment({ events: [event] }))
        .toEqual([{ ...event, time: '2026-09-04T13:20:00+00:00' }]);
    });

    test('keeps the reported time of an event that already carries one', () => {
      const event = {
        geojson: { properties: { datetime: '2026-09-04T13:20:00+00:00' } },
        id: 'event-1',
        time: '2026-09-04T06:20:00-07:00',
      };

      expect(getReportsForPatrolSegment({ events: [event] })).toEqual([event]);
    });

    test('leaves an event with neither a reported time nor a geojson untouched', () => {
      const event = { id: 'event-1' };

      expect(getReportsForPatrolSegment({ events: [event] })).toEqual([event]);
    });
  });

  describe('filterActivityItemsForPatrolSegment', () => {
    const leg = { time_range: { end_time: '2026-04-13T10:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' } };

    test('keeps the items written while the leg ran', () => {
      const item = { id: 'note-1', updated_at: '2026-04-13T09:00:00.000Z' };

      expect(filterActivityItemsForPatrolSegment([item], leg)).toEqual([item]);
    });

    test('drops the items written before the leg began', () => {
      expect(filterActivityItemsForPatrolSegment([{ updated_at: '2026-04-13T07:59:59.000Z' }], leg)).toEqual([]);
    });

    test('drops the items written after the leg ended', () => {
      expect(filterActivityItemsForPatrolSegment([{ updated_at: '2026-04-13T10:00:01.000Z' }], leg)).toEqual([]);
    });

    test('keeps an item written the instant the leg began', () => {
      const item = { updated_at: '2026-04-13T08:00:00.000Z' };

      expect(filterActivityItemsForPatrolSegment([item], leg)).toEqual([item]);
    });

    test('drops an item written the instant the leg ended, which the next leg claims', () => {
      expect(filterActivityItemsForPatrolSegment([{ updated_at: '2026-04-13T10:00:00.000Z' }], leg)).toEqual([]);
    });

    test('keeps everything written since a leg that has not ended', () => {
      const item = { updated_at: '2027-04-13T09:00:00.000Z' };

      expect(filterActivityItemsForPatrolSegment(
        [item],
        { time_range: { start_time: '2026-04-13T08:00:00.000Z' } }
      )).toEqual([item]);
    });

    test('falls back to the creation date and then to the oldest update', () => {
      const createdItem = { created_at: '2026-04-13T09:00:00.000Z' };
      const updatedItem = {
        updates: [{ time: '2027-04-13T18:00:00.000Z' }, { time: '2026-04-13T09:30:00.000Z' }],
      };

      expect(filterActivityItemsForPatrolSegment([createdItem, updatedItem], leg))
        .toEqual([createdItem, updatedItem]);
    });

    test('keeps a note on the leg it was written on after it is edited later', () => {
      const editedNote = { created_at: '2026-04-13T09:00:00.000Z', updated_at: '2026-04-13T18:00:00.000Z' };

      expect(filterActivityItemsForPatrolSegment([editedNote], leg)).toEqual([editedNote]);
    });

    test('returns an empty list for a leg that never began', () => {
      expect(filterActivityItemsForPatrolSegment([{ updated_at: '2026-04-13T09:00:00.000Z' }], {})).toEqual([]);
    });
  });

  describe('actualStartTimeForPatrolSegment', () => {
    test('returns the time the leg really began', () => {
      expect(actualStartTimeForPatrolSegment({ time_range: { start_time: '2026-04-13T08:00:00.000Z' } }))
        .toEqual(new Date('2026-04-13T08:00:00.000Z'));
    });

    test('returns null for a leg that was only scheduled to begin', () => {
      expect(actualStartTimeForPatrolSegment({ scheduled_start: '2026-04-13T08:00:00.000Z' })).toBeNull();
    });
  });

  describe('actualEndTimeForPatrolSegment', () => {
    test('returns the time the leg really ended', () => {
      expect(actualEndTimeForPatrolSegment({ time_range: { end_time: '2026-04-13T10:00:00.000Z' } }))
        .toEqual(new Date('2026-04-13T10:00:00.000Z'));
    });

    test('returns null for a leg that was only scheduled to end', () => {
      expect(actualEndTimeForPatrolSegment({ scheduled_end: '2026-04-13T10:00:00.000Z' })).toBeNull();
    });
  });

  describe('effectiveEndTimeForPatrolSegment', () => {
    const openLeg = { time_range: { start_time: '2026-04-13T08:00:00.000Z' } };

    afterEach(() => {
      jest.useRealTimers();
    });

    test('returns the leg own end time', () => {
      const leg = { time_range: { end_time: '2026-04-13T10:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' } };

      expect(effectiveEndTimeForPatrolSegment({ state: 'open' }, leg))
        .toEqual(new Date('2026-04-13T10:00:00.000Z'));
    });

    test('returns null while the leg is still running', () => {
      expect(effectiveEndTimeForPatrolSegment({ state: 'open' }, openLeg)).toBeNull();
    });

    test('falls back to the moment the patrol was closed', () => {
      const patrol = {
        state: 'done',
        updates: [{ time: '2026-04-13T11:00:00.000Z', type: 'update_patrol_state' }],
      };

      expect(effectiveEndTimeForPatrolSegment(patrol, openLeg)).toEqual(new Date('2026-04-13T11:00:00.000Z'));
    });

    test('falls back to the latest activity of a closed patrol listed without its history', () => {
      const patrol = { last_activity_at: '2026-04-13T11:30:00.000Z', state: 'cancelled' };

      expect(effectiveEndTimeForPatrolSegment(patrol, openLeg)).toEqual(new Date('2026-04-13T11:30:00.000Z'));
    });

    test('falls back to the leg start when the closed patrol records no state change', () => {
      expect(effectiveEndTimeForPatrolSegment({ state: 'cancelled' }, openLeg))
        .toEqual(new Date('2026-04-13T08:00:00.000Z'));
    });

    test('falls back to the start of the leg that took over from one left open', () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-04-13T12:00:00.000Z'));

      const takeoverLeg = { time_range: { start_time: '2026-04-13T09:00:00.000Z' } };

      expect(effectiveEndTimeForPatrolSegment(
        { patrol_segments: [openLeg, takeoverLeg], state: 'open' },
        openLeg
      )).toEqual(new Date('2026-04-13T09:00:00.000Z'));
    });

    test('stays open while the only leg planned after it has not begun', () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-04-13T12:00:00.000Z'));

      const plannedLeg = { time_range: { start_time: '2026-04-13T18:00:00.000Z' } };

      expect(effectiveEndTimeForPatrolSegment(
        { patrol_segments: [openLeg, plannedLeg], state: 'open' },
        openLeg
      )).toBeNull();
    });
  });

  describe('getElapsedTimeForPatrolSegment', () => {
    test('measures from the leg start to its end', () => {
      const leg = { time_range: { end_time: '2026-04-13T10:00:00.000Z', start_time: '2026-04-13T08:00:00.000Z' } };

      expect(getElapsedTimeForPatrolSegment(leg, Date.now())).toBe(2 * 60 * 60 * 1000);
    });

    test('measures to the fallback while the leg has no end', () => {
      const leg = { time_range: { start_time: '2026-04-13T08:00:00.000Z' } };

      expect(getElapsedTimeForPatrolSegment(leg, new Date('2026-04-13T09:00:00.000Z').getTime()))
        .toBe(60 * 60 * 1000);
    });

    test('returns no elapsed time for a leg that never began', () => {
      expect(getElapsedTimeForPatrolSegment({ scheduled_start: '2026-04-13T08:00:00.000Z' }, Date.now())).toBe(0);
    });
  });

  describe('calcPatrolSegmentState', () => {
    const patrolWith = (leg, state = 'open') => ({ patrol_segments: [leg], state });

    test('reports a leg that is running as active', () => {
      const leg = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };

      expect(calcPatrolSegmentState(patrolWith(leg), leg)).toBe(ACTIVE);
    });

    test('reports a leg that has ended as done', () => {
      const leg = {
        time_range: {
          end_time: subHours(new Date(), 1).toISOString(),
          start_time: subHours(new Date(), 2).toISOString(),
        },
      };

      expect(calcPatrolSegmentState(patrolWith(leg), leg)).toBe(DONE);
    });

    test('reports a leg of a cancelled patrol as cancelled', () => {
      const leg = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };

      expect(calcPatrolSegmentState(patrolWith(leg, 'cancelled'), leg)).toBe(CANCELLED);
    });

    test('reports a leg still running when the patrol was marked done as done', () => {
      const leg = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };

      expect(calcPatrolSegmentState(patrolWith(leg, 'done'), leg)).toBe(DONE);
    });

    test('reports a leg the patrol closed without it ever running as cancelled', () => {
      const runLeg = {
        time_range: {
          end_time: subHours(new Date(), 1).toISOString(),
          start_time: subHours(new Date(), 2).toISOString(),
        },
      };
      const unrunLegClosedByThePatrol = {
        scheduled_start: addHours(new Date(), 2).toISOString(),
        time_range: { end_time: subHours(new Date(), 1).toISOString(), start_time: null },
      };
      const patrol = { patrol_segments: [runLeg, unrunLegClosedByThePatrol], state: 'done' };

      expect(calcPatrolSegmentState(patrol, unrunLegClosedByThePatrol)).toBe(CANCELLED);
      expect(calcPatrolSegmentState(patrol, runLeg)).toBe(DONE);
    });

    test('reports a leg whose scheduled start has long passed as start overdue', () => {
      const leg = { scheduled_start: subHours(new Date(), 1).toISOString() };

      expect(calcPatrolSegmentState(patrolWith(leg), leg)).toBe(START_OVERDUE);
    });

    test('reports a leg about to begin as ready to start', () => {
      const leg = { scheduled_start: addMinutes(new Date(), DELTA_FOR_OVERDUE).toISOString() };

      expect(calcPatrolSegmentState(patrolWith(leg), leg)).toBe(READY_TO_START);
    });

    test('reports a leg due later on as scheduled', () => {
      const leg = { scheduled_start: addHours(new Date(), 2).toISOString() };

      expect(calcPatrolSegmentState(patrolWith(leg), leg)).toBe(SCHEDULED);
    });

    test('reports a leg with no start of any kind as invalid', () => {
      expect(calcPatrolSegmentState(patrolWith({}), {})).toBe(INVALID);
    });

    describe('a leg that follows another', () => {
      const runFirstLeg = {
        time_range: {
          end_time: subHours(new Date(), 1).toISOString(),
          start_time: subHours(new Date(), 3).toISOString(),
        },
      };
      const unrunFirstLeg = { scheduled_start: subHours(new Date(), 3).toISOString() };

      test('is scheduled while the patrol has not begun, even once its own start has passed', () => {
        const legPlannedAhead = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };
        const patrol = { patrol_segments: [unrunFirstLeg, legPlannedAhead], state: 'open' };

        expect(calcPatrolSegmentState(patrol, legPlannedAhead)).toBe(SCHEDULED);
        expect(calcPatrolSegmentState(patrol, unrunFirstLeg)).toBe(START_OVERDUE);
      });

      test('is active once the patrol has begun and its own start has passed', () => {
        const leg = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };
        const patrol = { patrol_segments: [runFirstLeg, leg], state: 'open' };

        expect(calcPatrolSegmentState(patrol, leg)).toBe(ACTIVE);
      });

      test('is scheduled while the patrol has not reached it', () => {
        const leg = { time_range: { start_time: addHours(new Date(), 2).toISOString() } };
        const patrol = { patrol_segments: [runFirstLeg, leg], state: 'open' };

        expect(calcPatrolSegmentState(patrol, leg)).toBe(SCHEDULED);
      });

      test('is never start overdue, since no action could start it', () => {
        const leg = { scheduled_start: subHours(new Date(), 1).toISOString() };
        const patrol = { patrol_segments: [runFirstLeg, leg], state: 'open' };

        expect(calcPatrolSegmentState(patrol, leg)).toBe(SCHEDULED);
      });

      test('is never ready to start either', () => {
        const leg = { scheduled_start: addMinutes(new Date(), DELTA_FOR_OVERDUE).toISOString() };
        const patrol = { patrol_segments: [runFirstLeg, leg], state: 'open' };

        expect(calcPatrolSegmentState(patrol, leg)).toBe(SCHEDULED);
      });

      test('is done once a later leg has taken over from it, whatever end it carries', () => {
        const leg = { time_range: { start_time: subHours(new Date(), 2).toISOString() } };
        const legAfterIt = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };
        const patrol = { patrol_segments: [runFirstLeg, leg, legAfterIt], state: 'open' };

        expect(calcPatrolSegmentState(patrol, leg)).toBe(DONE);
        expect(calcPatrolSegmentState(patrol, legAfterIt)).toBe(ACTIVE);
      });

      test('did not run when a later leg took over before it ever started', () => {
        const leg = { scheduled_start: subHours(new Date(), 2).toISOString() };
        const legAfterIt = { time_range: { start_time: subHours(new Date(), 1).toISOString() } };
        const patrol = { patrol_segments: [runFirstLeg, leg, legAfterIt], state: 'open' };

        expect(calcPatrolSegmentState(patrol, leg)).toBe(CANCELLED);
      });
    });

    describe('across every shape a patrol and a leg can take', () => {
      const at = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

      const STARTS = [
        {},
        { scheduled_start: at(-5) },
        { scheduled_start: at(0.5) },
        { scheduled_start: at(5) },
        { time_range: { start_time: at(-5) } },
        { time_range: { start_time: at(5) } },
      ];
      const ENDS = [
        {},
        { scheduled_end: at(-1) },
        { scheduled_end: at(8) },
        { time_range: { end_time: at(-1) } },
        { time_range: { end_time: at(8) } },
      ];
      const HEADS = [
        { time_range: { end_time: at(-4), start_time: at(-6) } },
        { scheduled_start: at(-6) },
      ];
      const TAILS = [
        { time_range: { end_time: null, start_time: at(9) } },
        { time_range: { end_time: null, start_time: at(-2) } },
      ];

      const patrols = ['open', 'done', 'cancelled'].flatMap((state) => HEADS.flatMap((head) => TAILS.flatMap(
        (tail) => STARTS.flatMap((start) => ENDS.flatMap((end) => {
          const leg = { ...start, ...end, time_range: { ...start.time_range, ...end.time_range } };

          return [
            { patrol_segments: [head, leg, tail], state },
            { patrol_segments: [leg, tail], state },
            { patrol_segments: [head, leg], state },
          ];
        }))
      )));

      const statesOf = (patrol) => patrol.patrol_segments.map((leg) => calcPatrolSegmentState(patrol, leg));

      test('only reports a leg as running while the clock is inside its own time range', () => {
        expect(patrols.filter((patrol) => patrol.patrol_segments.some(
          (leg) => calcPatrolSegmentState(patrol, leg) === ACTIVE && !isSegmentActive(leg)
        ))).toEqual([]);
      });

      test('never reports a leg running while the patrol itself is not', () => {
        expect(patrols.filter(
          (patrol) => calcPatrolState(patrol) !== ACTIVE && statesOf(patrol).includes(ACTIVE)
        )).toEqual([]);
      });

      test('never reports a leg other than the first as overdue or ready to start', () => {
        expect(patrols.filter((patrol) => statesOf(patrol).slice(1).some(
          (state) => state === START_OVERDUE || state === READY_TO_START
        ))).toEqual([]);
      });

      test('reports every leg of a cancelled patrol as cancelled, bar the ones that had ended', () => {
        expect(patrols.filter((patrol) => patrol.state === 'cancelled')
          .filter((patrol) => statesOf(patrol).some((state) => state !== CANCELLED && state !== DONE))).toEqual([]);
      });

      test('only reports a leg of a cancelled patrol as done once it has really ended', () => {
        expect(patrols.filter((patrol) => patrol.state === 'cancelled').filter((patrol) => patrol.patrol_segments.some(
          (leg) => calcPatrolSegmentState(patrol, leg) === DONE
            && !(leg.time_range?.start_time && leg.time_range?.end_time)
        ))).toEqual([]);
      });

      test('reports every leg of a patrol that is done as done or cancelled', () => {
        expect(patrols.filter((patrol) => patrol.state === 'done')
          .filter((patrol) => statesOf(patrol).some((state) => state !== DONE && state !== CANCELLED)))
          .toEqual([]);
      });
    });
  });

  describe('getPatrolSegmentLocationCoordinates', () => {
    const legTrackData = {
      points: { features: [{ geometry: { coordinates: [37.482, 0.232] } }] },
    };

    test('takes the last tracked position of the leg', () => {
      const leg = { end_location: { latitude: 1, longitude: 2 } };

      expect(getPatrolSegmentLocationCoordinates(leg, legTrackData)).toEqual([37.482, 0.232]);
    });

    test('falls back to where the leg was planned to end', () => {
      const leg = { end_location: { latitude: 1, longitude: 2 }, start_location: { latitude: 3, longitude: 4 } };

      expect(getPatrolSegmentLocationCoordinates(leg, null)).toEqual([2, 1]);
    });

    test('falls back to where the leg was planned to start', () => {
      expect(getPatrolSegmentLocationCoordinates({ start_location: { latitude: 3, longitude: 4 } }, null))
        .toEqual([4, 3]);
    });

    test('returns nothing for a leg with neither a track nor planned locations', () => {
      expect(getPatrolSegmentLocationCoordinates({}, null)).toBeNull();
    });
  });

  describe('getBoundsForPatrolSegment', () => {
    test('covers the track of the leg and the locations it was planned around', () => {
      const leg = { end_location: { latitude: 1, longitude: 1 }, start_location: { latitude: 0, longitude: 0 } };
      const legTrackData = {
        track: { features: [{ geometry: { coordinates: [[2, 2], [3, 3]], type: 'LineString' } }] },
      };

      expect(getBoundsForPatrolSegment(leg, legTrackData)).toEqual([0, 0, 3, 3]);
    });

    test('covers the locations of a leg nothing has tracked', () => {
      const leg = { end_location: { latitude: 1, longitude: 1 }, start_location: { latitude: 0, longitude: 0 } };

      expect(getBoundsForPatrolSegment(leg, null)).toEqual([0, 0, 1, 1]);
    });

    test('returns nothing for a leg with neither a track nor planned locations', () => {
      expect(getBoundsForPatrolSegment({}, null)).toBeNull();
    });
  });

  describe('hasPatrolSegmentNotRun', () => {
    const unrunLeg = { scheduled_start: addHours(new Date(), 2).toISOString(), time_range: {} };
    const runLeg = {
      time_range: {
        end_time: subHours(new Date(), 1).toISOString(),
        start_time: subHours(new Date(), 2).toISOString(),
      },
    };

    test('reports a pending leg of a patrol that is over as never run', () => {
      expect(hasPatrolSegmentNotRun({ patrol_segments: [runLeg, unrunLeg], state: 'done' }, unrunLeg)).toBe(true);
    });

    test('does not report a leg that really ran as never run', () => {
      expect(hasPatrolSegmentNotRun({ patrol_segments: [runLeg], state: 'done' }, runLeg)).toBe(false);
    });

    test('does not report a leg still ahead of a patrol under way as never run', () => {
      const patrol = { patrol_segments: [{ time_range: { start_time: subHours(new Date(), 1).toISOString() } }, unrunLeg], state: 'open' };

      expect(hasPatrolSegmentNotRun(patrol, unrunLeg)).toBe(false);
    });
  });

  describe('patrolHasGeoDataToDisplay', () => {
    const startStopGeometries = { lines: null, points: { features: [{ geometry: { coordinates: [1, 1] } }] } };

    test('reports a patrol whose track has a line as having geo data to display', () => {
      expect(patrolHasGeoDataToDisplay({ track: { features: [{ geometry: { coordinates: [[0, 0], [1, 1]] } }] } })).toBe(true);
    });

    test('does not report a patrol that only has start and stop markers as having geo data to display', () => {
      expect(patrolHasGeoDataToDisplay(null, startStopGeometries)).toBe(false);
    });

    test('does not report a patrol without a track as having geo data to display', () => {
      expect(patrolHasGeoDataToDisplay(null)).toBe(false);
    });
  });

  describe('patrolHasTrackData', () => {
    test('reports a patrol whose tracked subjects have tracks as having track data', () => {
      expect(patrolHasTrackData({ hasTrackData: true })).toBe(true);
    });

    test('does not report a patrol whose tracked subjects have no tracks as having track data', () => {
      expect(patrolHasTrackData({ hasTrackData: false })).toBe(false);
    });
  });

  describe('patrolStateAllowsTrackDisplay', () => {
    test('allows a running patrol to display tracks', () => {
      expect(patrolStateAllowsTrackDisplay(activePatrol)).toBe(true);
    });

    test('allows a finished patrol to display tracks', () => {
      expect(patrolStateAllowsTrackDisplay(donePatrol)).toBe(true);
    });

    test('allows a patrol called off after it began to display tracks', () => {
      expect(patrolStateAllowsTrackDisplay(cancelledPatrol)).toBe(true);
    });

    test('allows a patrol whose running leg is a pause to display tracks', () => {
      const pausedPatrol = {
        ...activePatrol,
        patrol_segments: [{ ...activePatrol.patrol_segments[0], is_pause: true }],
      };

      expect(patrolStateAllowsTrackDisplay(pausedPatrol)).toBe(true);
    });

    test('does not allow a patrol no leg of which has begun to display tracks', () => {
      expect(patrolStateAllowsTrackDisplay(scheduledPatrol)).toBe(false);
    });

    test('does not allow a patrol without legs to display tracks', () => {
      expect(patrolStateAllowsTrackDisplay({ ...newPatrol, patrol_segments: [] })).toBe(false);
    });
  });

  describe('calcColorThemeForPatrolState', () => {
    test('gives every patrol state a theme', () => {
      Object.values(PATROL_UI_STATES).forEach((patrolState) => {
        expect(calcColorThemeForPatrolState(patrolState)).toBeDefined();
      });
    });

    test('gives a paused patrol the paused theme', () => {
      expect(calcColorThemeForPatrolState(PAUSED)).toEqual({
        background: 'color-mix(in srgb, var(--er-ui-patrol-status-paused), white 95%)',
        base: 'var(--er-ui-patrol-status-paused)',
      });
    });
  });

  describe('PATROL_SAVE_ACTIONS.addFile', () => {
    test('uploads the file against the saved patrol without going through the store', () => {
      const upload = Promise.resolve({ data: {} });
      uploadPatrolFile.mockReturnValue(upload);

      const file = new File(['content'], 'photo.png');

      expect(PATROL_SAVE_ACTIONS.addFile(file).action('patrol-1')).toBe(upload);
      expect(uploadPatrolFile).toHaveBeenCalledWith('patrol-1', file);
      expect(store.dispatch).not.toHaveBeenCalled();
    });
  });

  describe('calcTitleAndSubtitleForPatrol', () => {
    const PATROL_TYPES = [{ display: 'Dog Patrol', value: 'dog_patrol' }];

    const buildPatrol = (title, patrolType = 'dog_patrol') => ({
      patrol_segments: [{ leader: { name: 'Alex' }, patrol_type: patrolType, time_range: {} }],
      title,
    });

    test('goes by the patrol type of an untitled patrol rather than its leader', () => {
      expect(calcTitleAndSubtitleForPatrol(buildPatrol(null), PATROL_TYPES)).toEqual({ subtitle: null, title: 'Dog Patrol' });
      expect(calcTitleAndSubtitleForPatrol(buildPatrol(' '), PATROL_TYPES)).toEqual({ subtitle: null, title: 'Dog Patrol' });
    });

    test('shows the patrol type below a title of its own only', () => {
      expect(calcTitleAndSubtitleForPatrol(buildPatrol('North sweep'), PATROL_TYPES))
        .toEqual({ subtitle: 'Dog Patrol', title: 'North sweep' });
      expect(calcTitleAndSubtitleForPatrol(buildPatrol('Dog Patrol'), PATROL_TYPES))
        .toEqual({ subtitle: null, title: 'Dog Patrol' });
    });

    test('keeps the title of a patrol without legs', () => {
      expect(calcTitleAndSubtitleForPatrol({ patrol_segments: [], title: 'North sweep' }, PATROL_TYPES))
        .toEqual({ subtitle: null, title: 'North sweep' });
    });
  });

  describe('formatPatrolStateTitleDate', () => {
    beforeEach(() => {
      setDisplayTimeZone('America/Los_Angeles');
    });

    afterEach(() => {
      jest.useRealTimers();
      setDisplayTimeZone(null);
    });

    test('shows only the time of a date that is today in the display time zone', () => {
      jest.useFakeTimers({ now: new Date('2026-03-01T03:00:00Z') });

      expect(formatPatrolStateTitleDate(new Date('2026-02-28T20:00:00Z'))).toBe('12:00');
    });

    test('leaves out the year of a date from this year in the display time zone', () => {
      jest.useFakeTimers({ now: new Date('2027-01-01T03:00:00Z') });

      expect(formatPatrolStateTitleDate(new Date('2026-06-01T19:00:00Z'))).toBe('1 Jun 12:00');
    });
  });
});
