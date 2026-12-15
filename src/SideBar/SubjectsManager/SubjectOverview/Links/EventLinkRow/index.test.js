import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { fetchEvent } from '../../../../../ducks/events';
import { mockStore } from '../../../../../__test-helpers/MockStore';
import { render, screen, within } from '../../../../../test-utils';
import { TrackerContext } from '../../../../../utils/analytics';

import EventLinkRow from './';

jest.mock('../../../../../ducks/events', () => ({
  ...jest.requireActual('../../../../../ducks/events'),
  fetchEvent: jest.fn(),
}));
jest.mock('../../../../../ReportFormSummary', () => {
  const MockReportFormSummary = ({ report }) => <p>Summary of {report.title}</p>;

  return MockReportFormSummary;
});

describe('SideBar - SubjectsManager - SubjectOverview - Links - EventLinkRow', () => {
  let event;
  let eventStore;
  let track;

  beforeEach(() => {
    event = {
      event_type: 'snare_rep',
      id: 'snare-id',
      priority: 300,
      serial_number: 1,
      time: '2026-11-06T17:30:00Z',
      title: null,
    };
    eventStore = {};
    track = jest.fn();

    fetchEvent.mockImplementation(() => () => new Promise(() => {}));
  });

  const renderEventLinkRow = () => render(
    <Provider store={mockStore({
      data: {
        eventStore,
        eventTypes: [{ display: 'Snare', icon_id: 'snare_rep', id: 'snare-type', value: 'snare_rep' }],
        patrolTypes: [],
      },
      view: {},
    })}>
      <TrackerContext.Provider value={{ track }}>
        <ul>
          <EventLinkRow event={event} />
        </ul>
      </TrackerContext.Provider>
    </Provider>
  );

  const loadFullEvent = () => {
    eventStore[event.id] = {
      ...event,
      event_details: {},
      files: [],
      notes: [],
      title: 'Snare by the river',
      updates: [],
    };
  };

  test('links to the event, titled by its type when it has no title of its own', () => {
    renderEventLinkRow();

    expect(screen.getByRole('link', { name: 'View event Snare' })).toHaveAttribute('href', '/events/snare-id');
    expect(screen.getByRole('listitem')).toHaveTextContent('Snare');
  });

  test('shows the serial number of the event', () => {
    renderEventLinkRow();

    expect(screen.getByRole('listitem')).toHaveTextContent('Event number 1');
  });

  test('says the subject reported the event', () => {
    renderEventLinkRow();

    expect(screen.getByRole('listitem')).toHaveTextContent('Reported By');
  });

  test('colors its icon by the priority of the event', () => {
    renderEventLinkRow();

    expect(screen.getByRole('listitem').querySelector('.highPriority')).toBeInTheDocument();
  });

  test('colors its icon as having no priority for an event without one', () => {
    event.priority = 0;
    renderEventLinkRow();

    expect(screen.getByRole('listitem').querySelector('.noPriority')).toBeInTheDocument();
  });

  test('does not load the summary of the event until the user expands it', () => {
    renderEventLinkRow();

    expect(screen.getByRole('button', { name: 'Expand Snare' })).toHaveAttribute('aria-expanded', 'false');
    expect(fetchEvent).not.toHaveBeenCalled();
  });

  test('loads and shows the summary of the event when the user expands it', async () => {
    renderEventLinkRow();

    await userEvent.click(screen.getByRole('button', { name: 'Expand Snare' }));

    expect(fetchEvent).toHaveBeenCalledWith('snare-id');
    expect(screen.getByRole('status')).toHaveTextContent('Loading Snare');
    expect(screen.getByRole('button', { name: 'Collapse Snare' })).toHaveAttribute('aria-expanded', 'true');
    expect(track).toHaveBeenCalledWith('Expand a link of a subject', 'event');
  });

  test('shows a skeleton of the summary while the event loads', async () => {
    renderEventLinkRow();

    await userEvent.click(screen.getByRole('button', { name: 'Expand Snare' }));

    expect(within(screen.getByRole('status')).getByTestId('reportFormSummarySkeleton'))
      .toHaveAttribute('aria-hidden', 'true');
  });

  test('does not load the summary again when the user collapses and expands the row while it loads', async () => {
    fetchEvent.mockImplementation(() => () => new Promise(() => {}));
    renderEventLinkRow();

    await userEvent.click(screen.getByRole('button', { name: 'Expand Snare' }));
    await userEvent.click(screen.getByRole('button', { name: 'Collapse Snare' }));
    await userEvent.click(screen.getByRole('button', { name: 'Expand Snare' }));

    expect(fetchEvent).toHaveBeenCalledTimes(1);
  });

  test('shows the summary of an event already loaded without loading it again', async () => {
    loadFullEvent();
    renderEventLinkRow();

    await userEvent.click(screen.getByRole('button', { name: /^Expand/ }));

    expect(screen.getByText('Summary of Snare by the river')).toBeInTheDocument();
    expect(fetchEvent).not.toHaveBeenCalled();
  });

  test('expands when the user clicks the row', async () => {
    renderEventLinkRow();

    await userEvent.click(screen.getByText('Reported By'));

    expect(screen.getByRole('button', { name: 'Collapse Snare' })).toBeInTheDocument();
  });

  test('does not expand when the user opens the event', async () => {
    renderEventLinkRow();

    await userEvent.click(screen.getByRole('link', { name: 'View event Snare' }));

    expect(fetchEvent).not.toHaveBeenCalled();
  });

  test('lets the user try again when the summary of the event could not be loaded', async () => {
    fetchEvent.mockImplementationOnce(() => () => Promise.reject(new Error('Network error')));
    renderEventLinkRow();

    await userEvent.click(screen.getByRole('button', { name: 'Expand Snare' }));

    expect(await screen.findByText('The event couldn\'t be loaded.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(fetchEvent).toHaveBeenCalledTimes(2);
  });
});
