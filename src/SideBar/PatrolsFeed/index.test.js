import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { activePatrol, donePatrol } from '../../__test-helpers/fixtures/patrols';
import { mockStore } from '../../__test-helpers/MockStore';
import PatrolList from '../../PatrolList';
import { render, screen } from '../../test-utils';
import useFeedTableView from '../../FeedTable/useFeedTableView';
import useNavigate from '../../hooks/useNavigate';
import useFetchPatrolsFeed from '../useFetchPatrolsFeed';

import PatrolsFeed from './';

jest.mock('../../FeedTable/PatrolsTable', () => {
  const PatrolsTable = () => <div data-testid="patrolsTable" />;

  return PatrolsTable;
});
jest.mock('../../FeedTable/useFeedTableView', () => jest.fn());
jest.mock('../../hooks/useNavigate', () => jest.fn());
jest.mock('../useFetchPatrolsFeed', () => jest.fn());
/* eslint-disable-next-line react/display-name */
jest.mock('../../PatrolFilter', () => () => <h6>Patrol Filter</h6>);
jest.mock('../../PatrolList', () => jest.fn());

describe('SideBar - PatrolsFeed', () => {
  let store, navigate;

  beforeEach(() => {
    store = {
      data: {
        patrolsFeed: { count: null, next: null, results: [] },
        patrolStore: {},
      },
      view: {},
    };

    navigate = jest.fn();
    useNavigate.mockImplementation(() => navigate);
    useFeedTableView.mockImplementation(() => ({ isTableView: false }));
    useFetchPatrolsFeed.mockImplementation(() => ({ loadingPatrolsFeed: false }));
    PatrolList.mockImplementation(() => null);
  });

  const renderPatrolsFeed = () => render(
    <Provider store={mockStore(store)}>
      <PatrolsFeed />
    </Provider>
  );

  test('shows the patrol filter', () => {
    renderPatrolsFeed();

    expect(screen.getByRole('heading', { name: 'Patrol Filter' })).toBeInTheDocument();
  });

  test('shows the patrol list while loading the patrols feed', () => {
    useFetchPatrolsFeed.mockImplementation(() => ({ loadingPatrolsFeed: true }));
    PatrolList.mockImplementation(({ loading }) => <div>{loading ? 'Loading patrols' : 'Patrols loaded'}</div>);

    renderPatrolsFeed();

    expect(screen.getByText('Loading patrols')).toBeInTheDocument();
  });

  test('shows a skeleton of the table until the table view loads', async () => {
    useFeedTableView.mockImplementation(() => ({ isTableView: true }));

    renderPatrolsFeed();

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
    expect(screen.getByTestId('feedTableSkeleton')).toBeInTheDocument();
    expect(await screen.findByTestId('patrolsTable')).toBeInTheDocument();
    expect(screen.queryByTestId('feedTableSkeleton')).not.toBeInTheDocument();
  });

  test('shows the patrol list with the sorted patrols', () => {
    store.data.patrolsFeed = { count: null, next: null, results: [donePatrol.id, activePatrol.id] };
    store.data.patrolStore = {
      [donePatrol.id]: donePatrol,
      [activePatrol.id]: activePatrol,
    };

    PatrolList.mockImplementation(({ patrols }) => (
      <ul>
        {patrols.map((patrol) => <li key={patrol.id}>{patrol.title}</li>)}
      </ul>
    ));

    renderPatrolsFeed();

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      activePatrol.title,
      donePatrol.title,
    ]);
  });

  test('navigates to the patrol overview when a patrol is clicked', async () => {
    store.data.patrolsFeed = { count: null, next: null, results: [activePatrol.id] };
    store.data.patrolStore = { [activePatrol.id]: activePatrol };

    PatrolList.mockImplementation(({ patrols, onItemClick }) => (
      <ul>
        {patrols.map((patrol) => (
          <li key={patrol.id}>
            <button onClick={() => onItemClick(patrol.id)}>{patrol.title}</button>
          </li>
        ))}
      </ul>
    ));

    renderPatrolsFeed();

    await userEvent.click(screen.getByRole('button', { name: activePatrol.title }));

    expect(navigate).toHaveBeenCalledWith(activePatrol.id);
  });
});
