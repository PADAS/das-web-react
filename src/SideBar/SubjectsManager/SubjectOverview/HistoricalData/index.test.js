import { act } from 'react';
import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { announce } from '../../../../utils/announcer';
import { epsg5367 } from '../../../../__test-helpers/fixtures/location';
import { fetchSourceProviders, fetchSubjectObservationsPage } from '../../../../ducks/observations';
import { fetchSubjectSources } from '../../../../ducks/subjects';
import { generateWeeksAgoDate } from '../../../../utils/datetime';
import { GPS_FORMATS } from '../../../../utils/location';
import i18n from '../../../../i18nForTests';
import { mockStore } from '../../../../__test-helpers/MockStore';
import { render, screen, waitFor, within } from '../../../../test-utils';
import { SORT_DIRECTION } from '../../../../constants';
import { TrackerContext } from '../../../../utils/analytics';

import HistoricalData from './';

jest.mock('../../../../ducks/observations', () => ({
  ...jest.requireActual('../../../../ducks/observations'),
  fetchSourceProviders: jest.fn(),
  fetchSubjectObservationsPage: jest.fn(),
}));
jest.mock('../../../../ducks/subjects', () => ({
  ...jest.requireActual('../../../../ducks/subjects'),
  fetchSubjectSources: jest.fn(),
}));

const makeObservation = (id, recordedAt, deviceStatusProperties, location = { latitude: -1.3, longitude: 36.8 }) => ({
  device_status_properties: deviceStatusProperties,
  id,
  location,
  recorded_at: recordedAt,
  source: 'collar-source',
});

describe('SideBar - SubjectsManager - SubjectOverview - HistoricalData', () => {
  let observationsCount;
  let observations;
  let scrollIntoView;
  let store;
  let subject;
  let track;

  beforeEach(() => {
    observations = [
      makeObservation('latest', '2026-11-02T21:58:00Z', [{ label: 'battery', units: '%', value: 80 }]),
      makeObservation('earlier', '2026-11-02T20:00:00Z', [{ label: 'temperature', units: '', value: 24 }]),
    ];
    observationsCount = 2;
    scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    store = {
      data: { sourceProviders: [{ display_name: 'Savannah Tracking', provider_key: 'savannah-tracking' }] },
      view: {
        coordinateReferenceSystems: {
          selectedCoordinateRepresentations: Object.values(GPS_FORMATS),
          storedSystems: [],
        },
        userPreferences: { gpsFormat: GPS_FORMATS.DEG },
      },
    };
    subject = { id: 'najin', name: 'Najin', subject_type: 'wildlife' };
    track = jest.fn();

    fetchSubjectObservationsPage
      .mockImplementation(() => async () => ({ count: observationsCount, results: observations }));
    fetchSourceProviders.mockImplementation(() => async () => {});
    fetchSubjectSources.mockImplementation(() => async () => [
      { id: 'collar-source', manufacturer_id: 'COLLAR-01', provider: 'savannah-tracking' },
    ]);
  });

  afterEach(() => {
    delete Element.prototype.scrollIntoView;
  });

  const renderHistoricalData = () => render(
    <Provider store={mockStore(store)}>
      <TrackerContext.Provider value={{ track }}>
        <HistoricalData subject={subject} />
      </TrackerContext.Provider>
    </Provider>
  );

  const findTable = () => screen.findByRole('table', { name: 'Observations of Najin' });

  const getRowCells = (rowIndex) => within(screen.getAllByRole('row')[rowIndex]).getAllByRole('cell')
    .map((cell) => cell.textContent);

  test('shows a loader until the observations load', () => {
    fetchSubjectObservationsPage.mockImplementation(() => () => new Promise(() => {}));
    renderHistoricalData();

    expect(screen.getByText('Loading the historical data')).toBeInTheDocument();
  });

  test('shows a skeleton of the table while the observations load', () => {
    fetchSubjectObservationsPage.mockImplementation(() => () => new Promise(() => {}));
    renderHistoricalData();

    expect(screen.getByTestId('historicalDataSkeleton'))
      .toHaveAttribute('aria-hidden', 'true');
  });

  test('requests the first page of observations, most recent first', async () => {
    renderHistoricalData();

    await findTable();

    expect(fetchSubjectObservationsPage)
      .toHaveBeenCalledWith('najin', expect.objectContaining({ page: 1, sortDirection: SORT_DIRECTION.down }));
  });

  test('shows a column for each reading on the page, then the source provider, the time and the location', async () => {
    renderHistoricalData();

    await findTable();

    expect(screen.getAllByRole('columnheader').map((columnHeader) => columnHeader.textContent))
      .toEqual(['battery', 'temperature', 'Observed By', 'Time', 'Location']);
    expect(getRowCells(1)).toEqual(['80 %', '-', 'Savannah Tracking', '02 Nov 26 21:58', '-1.300000°, 36.800000°']);
    expect(getRowCells(2)).toEqual(['-', '24', 'Savannah Tracking', '02 Nov 26 20:00', '-1.300000°, 36.800000°']);
  });

  test('keeps a column first for each latest reading of the subject, even on a page that did not report it', async () => {
    subject.device_status_properties = [{ label: 'speed', units: 'km/h', value: 12 }];
    renderHistoricalData();

    await findTable();

    expect(screen.getAllByRole('columnheader').map((columnHeader) => columnHeader.textContent))
      .toEqual(['speed', 'battery', 'temperature', 'Observed By', 'Time', 'Location']);
    expect(getRowCells(1)).toEqual(['-', '80 %', '-', 'Savannah Tracking', '02 Nov 26 21:58', '-1.300000°, 36.800000°']);
  });

  test('shows an empty location for an observation without a position', async () => {
    observations = [makeObservation('no-position', '2026-11-02T21:58:00Z', [], { latitude: 0, longitude: 0 })];
    renderHistoricalData();

    await findTable();

    expect(getRowCells(1)).toEqual(['Savannah Tracking', '02 Nov 26 21:58', '-']);
  });

  test('describes a location outside the area of the chosen coordinate system as shown in degrees', async () => {
    store.view.coordinateReferenceSystems.storedSystems = [epsg5367];
    store.view.userPreferences.gpsFormat = '5367';
    renderHistoricalData();

    await findTable();

    expect(screen.getAllByText('-1.300000°, 36.800000°')[0]).toHaveAccessibleDescription(
      'Location is displayed in DEG format. EPSG:5367 CR05 / CRTM05 is not supported at this location.'
    );
  });

  test('does not describe a location inside the area of the chosen coordinate system', async () => {
    renderHistoricalData();

    await findTable();

    expect(screen.getAllByText('-1.300000°, 36.800000°')[0]).not.toHaveAccessibleDescription();
  });

  test('does not show the location of a static subject', async () => {
    subject.is_static = true;
    renderHistoricalData();

    await findTable();

    expect(screen.queryByRole('columnheader', { name: 'Location' })).not.toBeInTheDocument();
  });

  test('requests the source providers when they were not loaded yet', async () => {
    store.data.sourceProviders = null;
    renderHistoricalData();

    await findTable();

    expect(fetchSourceProviders).toHaveBeenCalledTimes(1);
  });

  test('does not request the source providers again once they are loaded', async () => {
    renderHistoricalData();

    await findTable();

    expect(fetchSourceProviders).not.toHaveBeenCalled();
  });

  test('names the provider of the source by its key when the providers cannot be loaded', async () => {
    store.data.sourceProviders = null;
    fetchSourceProviders.mockImplementation(() => async () => {
      throw new Error('Forbidden');
    });
    renderHistoricalData();

    await findTable();

    expect(getRowCells(1)[2]).toBe('savannah-tracking');
  });

  test('lists the observations without their source, and says so, when the sources cannot be loaded', async () => {
    fetchSubjectSources.mockImplementation(() => async () => {
      throw new Error('Network error');
    });
    renderHistoricalData();

    await findTable();

    expect(getRowCells(1)[2]).toBe('-');
    expect(await screen.findByText('The observers couldn\'t be loaded.')).toBeInTheDocument();
    await waitFor(() => expect(announce).toHaveBeenCalledWith('The observers couldn\'t be loaded.'));
  });

  test('does not announce that the sources could not be loaded while there is no table to name them in', async () => {
    fetchSubjectSources.mockImplementation(() => async () => {
      throw new Error('Network error');
    });
    observations = [];
    renderHistoricalData();

    expect(await screen.findByText('This subject has no observations yet.')).toBeVisible();
    await waitFor(() => expect(fetchSubjectSources).toHaveBeenCalled());
    expect(screen.queryByText('The observers couldn\'t be loaded.')).not.toBeInTheDocument();
    expect(announce).not.toHaveBeenCalledWith('The observers couldn\'t be loaded.');
  });

  test('withdraws the announcement that the sources could not be loaded once the user tries again', async () => {
    const cancelAnnouncement = jest.fn();
    announce.mockImplementation((message) => message === 'The observers couldn\'t be loaded.'
      ? cancelAnnouncement
      : jest.fn());
    fetchSubjectSources.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    renderHistoricalData();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(cancelAnnouncement).toHaveBeenCalled();
  });

  test('names the source of each observation when the user tries again after the sources could not be loaded', async () => {
    fetchSubjectSources.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    renderHistoricalData();

    await findTable();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findAllByRole('cell', { name: 'Savannah Tracking' })).toHaveLength(2);
    expect(screen.queryByText('The observers couldn\'t be loaded.')).not.toBeInTheDocument();
    expect(fetchSubjectSources).toHaveBeenCalledTimes(2);
    expect(fetchSubjectObservationsPage).toHaveBeenCalledTimes(1);
  });

  test('moves through the pages of observations', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();

    expect(screen.getByText('Page 1 of 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'First page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(await screen.findByText('Page 2 of 3')).toBeVisible();
    expect(fetchSubjectObservationsPage).toHaveBeenLastCalledWith('najin', expect.objectContaining({ page: 2 }));
    expect(track).toHaveBeenCalledWith('Change the historical data page');

    await userEvent.click(screen.getByRole('button', { name: 'Last page' }));

    expect(await screen.findByText('Page 3 of 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Last page' })).toBeDisabled();
  });

  test('keeps focus on the page button the user pressed while it leads somewhere', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(await screen.findByText('Page 2 of 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveFocus();
  });

  test('keeps the page button the user pressed in view once the next page loads', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Page 2 of 3');

    expect(scrollIntoView.mock.contexts).toEqual([screen.getByRole('button', { name: 'Next page' })]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  test('moves focus to the previous page button once the user reaches the last page', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Last page' }));

    expect(await screen.findByText('Page 3 of 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Previous page' })).toHaveFocus();
  });

  test('moves focus to the next page button once the user reaches the first page', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Last page' }));
    await screen.findByText('Page 3 of 3');
    await userEvent.click(screen.getByRole('button', { name: 'First page' }));

    expect(await screen.findByText('Page 1 of 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveFocus();
  });

  test('ignores the page buttons while a page loads', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();

    fetchSubjectObservationsPage.mockImplementation(() => () => new Promise(() => {}));
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(fetchSubjectObservationsPage).toHaveBeenLastCalledWith('najin', expect.objectContaining({ page: 2 }));
    expect(fetchSubjectObservationsPage).toHaveBeenCalledTimes(2);
  });

  test('lists the oldest first from the first page once the user flips the sort', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Page 2 of 3');
    await userEvent.click(screen.getByRole('button', { name: 'Sort historical data in ascending order' }));

    expect(await screen.findByText('Page 1 of 3')).toBeVisible();
    expect(fetchSubjectObservationsPage)
      .toHaveBeenLastCalledWith('najin', expect.objectContaining({ page: 1, sortDirection: SORT_DIRECTION.up }));
    expect(track).toHaveBeenCalledWith('Sort the historical data of a subject', SORT_DIRECTION.up);
  });

  test('requests the observations of any date until the user picks a date range', async () => {
    renderHistoricalData();

    await findTable();

    expect(fetchSubjectObservationsPage)
      .toHaveBeenCalledWith('najin', expect.objectContaining({ since: null, until: null }));
    expect(screen.getByRole('button', { name: 'Dates' })).toHaveAttribute('aria-expanded', 'false');
  });

  test('lists the observations of the date range the user picks, from the first page', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Page 2 of 3');
    await userEvent.click(screen.getByRole('button', { name: 'Dates' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Date Range' }))
      .getByRole('button', { name: 'Last 7 days' }));

    expect(await screen.findByText('Page 1 of 3')).toBeVisible();
    expect(fetchSubjectObservationsPage).toHaveBeenLastCalledWith('najin', expect.objectContaining({
      page: 1,
      since: generateWeeksAgoDate(1).toISOString(),
      until: null,
    }));
    expect(screen.getByRole('button', { name: 'Dates, date filters applied' })).toBeVisible();
    expect(track).toHaveBeenCalledWith('Toggle the historical data dates popover');
  });

  test('lists the observations of any date again when the user resets the date range', async () => {
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Dates' }));
    await userEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reset date filters' }));

    expect(fetchSubjectObservationsPage)
      .toHaveBeenLastCalledWith('najin', expect.objectContaining({ since: null, until: null }));
    expect(screen.getByRole('button', { name: 'Dates' })).toBeVisible();
  });

  test('closes the date range when the user presses escape', async () => {
    renderHistoricalData();

    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Dates' }));
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Date Range' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dates' })).toHaveFocus();
  });

  test('says so when the date range the user picked has no observations', async () => {
    renderHistoricalData();

    await findTable();

    observations = [];
    observationsCount = 0;
    await userEvent.click(screen.getByRole('button', { name: 'Dates' }));
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));

    expect(await screen.findByText('No observations in this date range.')).toBeVisible();
  });

  test('says so when the subject has no observations', async () => {
    observations = [];
    observationsCount = 0;
    renderHistoricalData();

    expect(await screen.findByText('This subject has no observations yet.')).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Historical data pages' })).not.toBeInTheDocument();
  });

  test('does not load the observations or their sources again when the language changes', async () => {
    renderHistoricalData();
    await findTable();

    await act(async () => { await i18n.changeLanguage('es'); });
    await act(async () => { await i18n.changeLanguage('en-US'); });

    expect(fetchSubjectObservationsPage).toHaveBeenCalledTimes(1);
    expect(fetchSubjectSources).toHaveBeenCalledTimes(1);
  });

  test('lets the user try again when the observations could not be loaded', async () => {
    fetchSubjectObservationsPage.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    renderHistoricalData();

    expect(await screen.findByText('The historical data couldn\'t be loaded.')).toBeVisible();
    await waitFor(() => expect(announce)
      .toHaveBeenCalledWith('The historical data couldn\'t be loaded.', { isAssertive: true }));

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await findTable()).toBeVisible();
  });

  test('withdraws the announcement that the observations could not be loaded once the user tries again', async () => {
    const cancelAnnouncement = jest.fn();
    announce.mockImplementation((message) => message === 'The historical data couldn\'t be loaded.'
      ? cancelAnnouncement
      : jest.fn());
    fetchSubjectObservationsPage.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    renderHistoricalData();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(cancelAnnouncement).toHaveBeenCalled();
    expect(await findTable()).toBeVisible();
  });

  test('says the user may not view the observations, with nothing to retry or filter, when DAS forbids them', async () => {
    fetchSubjectObservationsPage.mockImplementation(() => async () => {
      throw Object.assign(new Error('Forbidden'), { response: { status: 403 } });
    });
    renderHistoricalData();

    expect(await screen.findByText('You don\'t have permission to view this subject\'s historical data.'))
      .toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dates' })).not.toBeInTheDocument();
    await waitFor(() => expect(announce).toHaveBeenCalledWith(
      'You don\'t have permission to view this subject\'s historical data.',
      { isAssertive: true }
    ));
  });

  test('lists the observations of a sort that failed once when they load on a later try', async () => {
    renderHistoricalData();

    await findTable();
    fetchSubjectObservationsPage.mockImplementationOnce(() => async () => {
      throw new Error('Network error');
    });
    await userEvent.click(screen.getByRole('button', { name: 'Sort historical data in ascending order' }));
    await screen.findByText('The historical data couldn\'t be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Sort historical data in descending order' }));
    await findTable();
    await userEvent.click(screen.getByRole('button', { name: 'Sort historical data in ascending order' }));

    expect(await findTable()).toBeVisible();
    expect(screen.queryByText('The historical data couldn\'t be loaded.')).not.toBeInTheDocument();
  });

  test('hides the pages when a page could not be loaded', async () => {
    observationsCount = 60;
    renderHistoricalData();

    await findTable();

    fetchSubjectObservationsPage.mockImplementation(() => async () => {
      throw new Error('Network error');
    });
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(await screen.findByText('The historical data couldn\'t be loaded.')).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Historical data pages' })).not.toBeInTheDocument();
  });
});
