import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { PERMISSION_KEYS, PERMISSIONS, PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';
import { TRACK_LENGTH_ORIGINS } from '../ducks/tracks';
import { UPDATE_PATROL_TRACK_STATE } from '../ducks/patrols';

import PatrolTrackLegend from '.';

jest.mock('../SvgIcon', () => {
  const SvgIcon = ({ title }) => <span>{title}</span>;

  return SvgIcon;
});

describe('PatrolTrackLegend', () => {
  const LEAD = { id: 'subjectLead', image_url: '/static/ranger.svg', name: 'Maya Chen' };

  const patrol = {
    id: 'patrol123',
    patrol_segments: [{
      leader: LEAD,
      time_range: { end_time: '2020-01-05T00:00:00.000Z', start_time: '2020-01-01T00:00:00.000Z' },
    }],
    state: 'done',
    title: 'Northern sweep',
  };

  let reduxStore, store;
  beforeAll(() => {
    jest.useFakeTimers({ advanceTimers: true }).setSystemTime(new Date('2020-01-06'));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    store = {
      data: {
        eventFilter: { filter: { date_range: { lower: '2020-01-01T06:00:00.000Z' } } },
        patrolStore: { [patrol.id]: patrol },
        patrolTeamAndTrackingOptions: { assets: [], leaders: [LEAD], members: [], teams: [] },
        subjectStore: {},
        tracks: {
          [LEAD.id]: {
            fetchedDateRange: { since: '2020-01-01T00:00:00.000Z' },
            points: { features: [], type: 'FeatureCollection' },
            track: {
              features: [{
                geometry: { coordinates: [[1, 0], [0, 0]], type: 'LineString' },
                properties: {
                  coordinateProperties: {
                    times: ['2020-01-05T00:00:00.000Z', '2020-01-01T00:00:00.000Z'],
                  },
                },
                type: 'Feature',
              }],
              type: 'FeatureCollection',
            },
          },
        },
        user: { permissions: { [PERMISSION_KEYS.PATROLS]: [PERMISSIONS.READ] } },
      },
      view: {
        patrolTrackState: { hiddenSubjects: { [patrol.id]: [LEAD.id] }, pinned: [], visible: [patrol.id] },
        systemConfig: { [SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]: true },
        timeSliderState: { active: false, virtualDate: null },
        trackSettings: {
          isTimeOfDayColoringActive: false,
          length: 21,
          origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
          timeOfDayTimeZone: null,
        },
      },
    };
  });

  const renderPatrolTrackLegend = () => {
    reduxStore = mockStore(store);

    return render(<Provider store={reduxStore}><PatrolTrackLegend /></Provider>);
  };

  const lastTrackStateAction = () => reduxStore.getActions()
    .filter((action) => action.type === UPDATE_PATROL_TRACK_STATE)
    .at(-1);

  test('lists the patrols with a track on the map', () => {
    renderPatrolTrackLegend();

    expect(screen.getByText('Patrol: Northern sweep')).toBeVisible();
  });

  test('links the title of a patrol with a track to its page', () => {
    renderPatrolTrackLegend();

    expect(screen.getByRole('link', { name: 'Patrol: Northern sweep' }))
      .toHaveAttribute('href', `/patrols/${patrol.id}`);
  });

  test('does not link the title of a patrol when patrol management is off', () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT] = false;
    renderPatrolTrackLegend();

    expect(screen.getByText('Patrol: Northern sweep')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Patrol: Northern sweep' })).not.toBeInTheDocument();
  });

  test('does not link the title of a patrol for a user who cannot read patrols', () => {
    store.data.user.permissions[PERMISSION_KEYS.PATROLS] = [];
    renderPatrolTrackLegend();

    expect(screen.getByText('Patrol: Northern sweep')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Patrol: Northern sweep' })).not.toBeInTheDocument();
  });

  test('lists the subjects a patrol track is made up of', async () => {
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));

    expect(screen.getByText(LEAD.name)).toBeVisible();
  });

  test('links the subjects a patrol track is made up of to their pages', async () => {
    store.view.systemConfig = {
      ...store.view.systemConfig,
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
    };
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));

    expect(screen.getByRole('link', { name: LEAD.name })).toHaveAttribute('href', `/subjects/${LEAD.id}`);
  });

  test('shows the distance the patrol covered over the track length', () => {
    renderPatrolTrackLegend();

    expect(screen.getByText('111.2km over 21 days')).toBeVisible();
  });

  test('shows the distance every patrol covered, and on each row its own', async () => {
    const otherLead = { id: 'subjectOtherLead', name: 'Jordan Reeves' };
    const otherPatrol = {
      ...patrol,
      id: 'patrol456',
      patrol_segments: [{ ...patrol.patrol_segments[0], leader: otherLead }],
      title: 'Southern sweep',
    };
    store.data.patrolStore[otherPatrol.id] = otherPatrol;
    store.data.patrolTeamAndTrackingOptions.leaders = [LEAD, otherLead];
    store.data.tracks[otherLead.id] = {
      ...store.data.tracks[LEAD.id],
      track: {
        ...store.data.tracks[LEAD.id].track,
        features: [{
          ...store.data.tracks[LEAD.id].track.features[0],
          geometry: { coordinates: [[2, 0], [0, 0]], type: 'LineString' },
        }],
      },
    };
    store.view.patrolTrackState.visible = [patrol.id, otherPatrol.id];
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));

    expect(screen.getByText('333.6km over 21 days')).toBeVisible();
    expect(screen.getAllByText('111.2km')).toHaveLength(2);
    expect(screen.getAllByText('222.4km')).toHaveLength(2);
  });

  test('shows only the track length until the tracks of every patrol have loaded', () => {
    store.data.tracks = {};
    renderPatrolTrackLegend();

    expect(screen.getByText('Over 21 days')).toBeVisible();
    expect(screen.queryByText(/km/)).not.toBeInTheDocument();
  });

  test('forgets the subjects the user hid on the patrol whose track is cleared', async () => {
    const otherPatrol = { ...patrol, id: 'patrol456', title: 'Southern sweep' };
    store.data.patrolStore[otherPatrol.id] = otherPatrol;
    store.view.patrolTrackState = {
      hiddenSubjects: { [otherPatrol.id]: [LEAD.id], [patrol.id]: [LEAD.id] },
      pinned: [],
      visible: [patrol.id, otherPatrol.id],
    };
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));
    await userEvent.click(screen.getByLabelText('Clear the tracks of Patrol: Northern sweep'));

    expect(lastTrackStateAction().payload).toEqual({
      hiddenSubjects: { [otherPatrol.id]: [LEAD.id] },
      pinned: [],
      visible: [otherPatrol.id],
    });
  });

  test('shows the colour the map draws a subject track in', async () => {
    store.data.tracks[LEAD.id].track.features[0].properties.stroke = '#33A02C';
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));

    expect(screen.getByTestId('tracksList-trackColor')).toHaveStyle({ backgroundColor: '#33A02C' });
  });

  test('does not show a colour for a subject whose track carries none', async () => {
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));

    expect(screen.queryByTestId('tracksList-trackColor')).not.toBeInTheDocument();
  });

  test('does not show track colours while time of day colouring is on', async () => {
    store.data.tracks[LEAD.id].track.features[0].properties.stroke = '#33A02C';
    store.view.trackSettings.isTimeOfDayColoringActive = true;
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'List of patrols' }));

    expect(screen.queryByTestId('tracksList-trackColor')).not.toBeInTheDocument();
  });

  test('forgets every hidden subject when every patrol track is cleared', async () => {
    renderPatrolTrackLegend();

    await userEvent.click(screen.getByRole('button', { name: 'Clear Tracks' }));

    expect(lastTrackStateAction().payload).toEqual({ hiddenSubjects: {}, pinned: [], visible: [] });
  });
});
