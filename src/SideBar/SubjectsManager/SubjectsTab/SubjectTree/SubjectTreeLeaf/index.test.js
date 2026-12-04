import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../../../../../__test-helpers/MockStore';
import { render, screen } from '../../../../../test-utils';
import { TrackerContext } from '../../../../../utils/analytics';

import SubjectTreeLeaf from './';

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="subjectTreeLeaf-location">{location.pathname}</p>;
};

const SUBJECT = {
  device_status_properties: [
    { label: 'Battery', units: '%', value: '80' },
    { default: true, label: 'Temperature', units: 'ºC', value: '31' },
  ],
  id: 'ranger-1',
  image_url: '/static/ranger-gray.svg',
  last_position: {
    geometry: { coordinates: [10, 20], type: 'Point' },
    properties: { coordinateProperties: { time: '2024-01-02T10:00:00Z' } },
  },
  name: 'Ranger 1',
  subject_subtype: 'ranger',
  subject_type: 'person',
  tracks_available: true,
};

describe('SideBar - SubjectsManager - SubjectsTab - SubjectTree - SubjectTreeLeaf', () => {
  let track;

  beforeEach(() => {
    track = jest.fn();
  });

  const renderSubjectTreeLeaf = (subject = SUBJECT) => render(
    <Provider store={mockStore({
      data: { mapLayerFilter: { hiddenSubjectIDs: [] } },
      view: { heatmapSubjectIDs: [], subjectTrackState: { pinned: [], visible: [] } },
    })}>
      <TrackerContext.Provider value={{ track }}>
        <ul>
          <SubjectTreeLeaf level={2} subject={subject} />
        </ul>

        <LocationDisplay />
      </TrackerContext.Provider>
    </Provider>,
    { initialEntries: ['/subjects'] }
  );

  test('shows the name of the subject and its default reading', () => {
    renderSubjectTreeLeaf();

    expect(screen.getByText('Ranger 1')).toBeVisible();
    expect(screen.getByText('Temperature: 31 ºC')).toBeVisible();
  });

  test('shows no reading for a subject with no default one', () => {
    renderSubjectTreeLeaf({ ...SUBJECT, device_status_properties: [] });

    expect(screen.queryByText(/Temperature/)).not.toBeInTheDocument();
  });

  test('shows when the subject was last updated', () => {
    renderSubjectTreeLeaf();

    expect(screen.getAllByRole('time')[0]).toHaveAttribute('dateTime', '2024-01-02T10:00:00.000Z');
  });

  test('shows no update time for a subject never updated', () => {
    renderSubjectTreeLeaf({ ...SUBJECT, last_position: null });

    expect(screen.queryByRole('time')).not.toBeInTheDocument();
  });

  test('controls the subject on the map', () => {
    renderSubjectTreeLeaf();

    expect(screen.getByRole('checkbox', { name: 'Show Ranger 1 on the map' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Show the track of Ranger 1' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Jump to Ranger 1' })).toBeEnabled();
  });

  test('links the subject to its page', async () => {
    renderSubjectTreeLeaf();

    await userEvent.click(screen.getByRole('link', { name: 'Ranger 1' }));

    expect(screen.getByTestId('subjectTreeLeaf-location')).toHaveTextContent('/subjects/ranger-1');
    expect(track).toHaveBeenCalledWith('Open a subject');
  });

  test('opens the page of the subject when the user clicks its row outside its controls', async () => {
    renderSubjectTreeLeaf();

    await userEvent.click(screen.getByRole('listitem'));

    expect(screen.getByTestId('subjectTreeLeaf-location')).toHaveTextContent('/subjects/ranger-1');
    expect(track).toHaveBeenCalledWith('Open a subject');
  });

  test('does not open the page of the subject when the user clicks a control of its row', async () => {
    renderSubjectTreeLeaf();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show Ranger 1 on the map' }));
    await userEvent.click(screen.getByRole('button', { name: 'Show the track of Ranger 1' }));

    expect(screen.getByTestId('subjectTreeLeaf-location')).toHaveTextContent(/^\/subjects$/);
  });
});
