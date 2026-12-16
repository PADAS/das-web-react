import { Provider } from 'react-redux';

import { mockStore } from '../../../../../__test-helpers/MockStore';
import { render, screen } from '../../../../../test-utils';
import { TrackerContext } from '../../../../../utils/analytics';

import PatrolLinkRow from './';

describe('SideBar - SubjectsManager - SubjectOverview - Links - PatrolLinkRow', () => {
  let patrol;

  beforeEach(() => {
    patrol = {
      id: 'patrol-id',
      patrol_segments: [
        {
          end_location: null,
          id: 'first-leg',
          leader: { id: 'other-ranger' },
          patrol_type: 'foot',
          scheduled_start: null,
          start_location: { latitude: -1.1, longitude: 36.1 },
          time_range: { end_time: '2026-10-28T19:00:00Z', start_time: '2026-10-28T18:00:00Z' },
        },
        {
          end_location: null,
          id: 'second-leg',
          leader: { id: 'najin' },
          patrol_type: 'foot',
          scheduled_start: null,
          start_location: { latitude: -1.3, longitude: 36.8 },
          time_range: { end_time: '2026-10-28T20:00:00Z', start_time: '2026-10-28T19:00:00Z' },
        },
      ],
      serial_number: 1,
      state: 'done',
      title: null,
    };
  });

  const renderPatrolLinkRow = () => render(
    <Provider store={mockStore({
      data: { patrolTypes: [{ display: 'Foot Patrol', icon_id: 'foot', id: 'foot-type', value: 'foot' }] },
      view: {},
    })}>
      <TrackerContext.Provider value={{ track: jest.fn() }}>
        <ul>
          <PatrolLinkRow patrol={patrol} />
        </ul>
      </TrackerContext.Provider>
    </Provider>
  );

  test('links to the patrol, titled by its type when it has no title of its own', () => {
    renderPatrolLinkRow();

    expect(screen.getByRole('link', { name: 'View patrol Foot Patrol' })).toHaveAttribute('href', '/patrols/patrol-id');
    expect(screen.getByRole('listitem')).toHaveTextContent('Foot Patrol');
  });

  test('shows the serial number of the patrol', () => {
    renderPatrolLinkRow();

    expect(screen.getByRole('listitem')).toHaveTextContent('Patrol number 1');
  });

  test('says the subject led the patrol, which started with its first leg', () => {
    renderPatrolLinkRow();

    expect(screen.getByRole('listitem')).toHaveTextContent('Team Lead28 Oct 26 18:00');
  });

  test('colors its icon by the state of the patrol', () => {
    renderPatrolLinkRow();

    expect(screen.getByRole('listitem').querySelector('.done')).toBeInTheDocument();
  });

  test('opens the patrol without offering to expand it', () => {
    renderPatrolLinkRow();

    expect(screen.getByRole('link', { name: 'View patrol Foot Patrol' })).toHaveAttribute('href', '/patrols/patrol-id');
    expect(screen.queryByRole('button', { name: /^Expand/ })).not.toBeInTheDocument();
  });
});
