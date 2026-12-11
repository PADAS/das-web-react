import { Provider } from 'react-redux';
import { Route, Routes, useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../../../../../__test-helpers/MockStore';
import { render, screen } from '../../../../../test-utils';
import { TrackerContext } from '../../../../../utils/analytics';

import LinkRow from './';

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="linkRow-location">{location.pathname}</p>;
};

describe('SideBar - SubjectsManager - SubjectOverview - Links - LinkRow', () => {
  let track;

  beforeEach(() => {
    track = jest.fn();
  });

  const renderLinkRow = (props = {}) => render(
    <Provider store={mockStore({ data: {}, view: {} })}>
      <TrackerContext.Provider value={{ track }}>
        <Routes>
          <Route element={<ul>
            <LinkRow
              icon={<svg data-testid="linkRow-icon" />}
              iconTheme="highPriority"
              label="Reported By"
              linkType="event"
              openButtonLabel="View event Snare"
              path="/events/snare"
              serialNumber={1234}
              serialNumberLabel="Event number"
              time="2026-11-06T17:30:00Z"
              title="Snare"
              {...props}
            />
          </ul>} path="/subjects/najin" />

          <Route element={null} path="*" />
        </Routes>

        <LocationDisplay />
      </TrackerContext.Provider>
    </Provider>,
    { initialEntries: ['/subjects/najin'] }
  );

  test('shows the serial number, the title, the relation, the time and the themed icon of the link', () => {
    renderLinkRow();

    expect(screen.getByRole('listitem')).toHaveTextContent('Event number 1234SnareReported By06 Nov 26 17:30');
    expect(screen.getByTestId('linkRow-icon').parentElement).toHaveClass('highPriority');
  });

  test('does not show a serial number for a link without one', () => {
    renderLinkRow({ serialNumber: null });

    expect(screen.queryByText('Event number')).not.toBeInTheDocument();
  });

  test('shows an empty time for a link without one', () => {
    renderLinkRow({ time: null });

    expect(screen.getByRole('listitem')).toHaveTextContent('Reported By-');
  });

  test('opens what it links from its open button', async () => {
    renderLinkRow();

    await userEvent.click(screen.getByRole('link', { name: 'View event Snare' }));

    expect(screen.getByTestId('linkRow-location')).toHaveTextContent('/events/snare');
    expect(track).toHaveBeenCalledWith('Open a link of a subject', 'event');
  });

  test('does not open what it links when the user clicks elsewhere in the row', async () => {
    renderLinkRow();

    await userEvent.click(screen.getByText('Reported By'));

    expect(screen.getByTestId('linkRow-location')).toHaveTextContent('/subjects/najin');
  });

  test('cannot expand, keeping the space of the expand button, when it has nothing to expand', () => {
    renderLinkRow();

    expect(screen.queryByRole('button', { name: 'Expand Snare' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View event Snare' }).parentElement.nextElementSibling)
      .toBeEmptyDOMElement();
  });

  test('expands from its expand button without opening what it links', async () => {
    const onToggleOpen = jest.fn();
    renderLinkRow({ children: <p>Summary</p>, collapseButtonLabel: 'Expand Snare', onToggleOpen });

    await userEvent.click(screen.getByRole('button', { name: 'Expand Snare' }));

    expect(onToggleOpen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('linkRow-location')).toHaveTextContent('/subjects/najin');
  });

  test('shows what it expands while open', () => {
    renderLinkRow({
      children: <p>Summary</p>,
      collapseButtonLabel: 'Collapse Snare',
      isOpen: true,
      onToggleOpen: jest.fn(),
    });

    expect(screen.getByRole('button', { name: 'Collapse Snare' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Summary')).toBeVisible();
  });
});
