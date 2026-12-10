import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { createMapMock } from '../../__test-helpers/mocks';
import { GPS_FORMATS } from '../../utils/location';
import { MapContext } from '../../MapContext';
import MapDrawingToolsContextProvider from '../../MapDrawingTools/ContextProvider';
import { newPatrol, overduePatrol,  patrolDefaultStoreData } from '../../__test-helpers/fixtures/patrols';
import { render, screen, within } from '../../test-utils';
import { setDisplayTimeZone } from '../../utils/datetime';
import { mockStore } from '../../__test-helpers/MockStore';

import PlanSection from '.';

jest.mock('mapbox-gl', () => ({
  ...jest.requireActual('mapbox-gl'),
  Popup: class {
    addTo() {}
    on() {}
    remove() {}
    setDOMContent() {}
    setOffset() {}
    trackPointer() {}
  },
}));

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useLocation: () => ({ pathname: '/patrols' }),
}));

jest.mock('../../ducks/patrols', () => ({
  ...jest.requireActual('../../ducks/patrols'),
  updatePatrol: jest.fn(),
}));

const onPatrolEndDateChange = jest.fn(),
  onPatrolEndLocationChange = jest.fn(),
  onPatrolObjectiveChange = jest.fn(),
  onPatrolReportedByChange = jest.fn(),
  onPatrolStartDateChange = jest.fn(),
  onPatrolStartLocationChange = jest.fn();
const store = {
  ...patrolDefaultStoreData,
  view: {
    ...patrolDefaultStoreData.view,
    coordinateReferenceSystems: {
      selectedCoordinateRepresentations: Object.values(GPS_FORMATS),
      storedSystems: [],
    },
    mapLocationSelection: { isPickingLocation: false },
    userPreferences: { gpsFormat: GPS_FORMATS.DEG },
  },
};
store.data.patrolTeamAndTrackingOptions.leaders.push({
  content_type: 'observations.subject',
  id: 'dba0e0a6-0083-41be-a0eb-99e956977748',
  name: 'Alex',
  subject_type: 'person',
  subject_subtype: 'ranger',
  common_name: null,
  additional: {},
  created_at: '2021-08-31T14:42:06.701541-07:00',
  updated_at: '2021-08-31T14:42:06.701557-07:00',
  is_active: true,
  tracks_available: false,
  image_url: '/static/ranger-black.svg'
});

describe('PatrolDetailView - PlanSection', () => {
  let map, mockedStore;
  beforeEach(() => {
    map = createMapMock();
  });

  const renderPlanSectionWithWrapper = (overwriteProps) => {
    mockedStore = mockStore(store);
    render(
      <Provider store={mockedStore}>
        <MapContext.Provider value={map}>
          <MapDrawingToolsContextProvider>
            <PlanSection
                  onPatrolEndDateChange={onPatrolEndDateChange}
                  onPatrolEndLocationChange={onPatrolEndLocationChange}
                  onPatrolObjectiveChange={onPatrolObjectiveChange}
                  onPatrolReportedByChange={onPatrolReportedByChange}
                  onPatrolStartDateChange={onPatrolStartDateChange}
                  onPatrolStartLocationChange={onPatrolStartLocationChange}
                  patrolForm={newPatrol}
                  {...overwriteProps}
              />
          </MapDrawingToolsContextProvider>
        </MapContext.Provider>
      </Provider>
    );
  };

  afterEach(() => {
    jest.restoreAllMocks();
    setDisplayTimeZone(null);
  });

  test('shows the name of the tracking subject for patrols that already exist', async () => {
    renderPlanSectionWithWrapper({ patrolForm: overduePatrol });

    const reportedBySelect = await screen.getByTestId('patrolDetailView-reportedBySelect');
    const selectionImage = await screen.getByAltText('Radio icon for Alex value');

    expect(within(reportedBySelect).queryByText('Select Device...')).toBeNull();
    expect(selectionImage).toHaveAttribute('src', 'https://localhost/static/ranger-black.svg');
    expect((await within(reportedBySelect).findByText('Alex'))).toBeDefined();
  });

  test('it should show the field empty for new patrols', async () => {
    renderPlanSectionWithWrapper();

    const reportedBySelect = await screen.getByTestId('patrolDetailView-reportedBySelect');
    const placeholderText = within(reportedBySelect).queryByText('Select Device...');

    expect(() => within(reportedBySelect).getByTestId('select-single-value')).toThrow();
    expect(placeholderText).toBeDefined();
  });

  test('triggers the onPatrolReportedByChange callback when the user selects a subject', async () => {
    renderPlanSectionWithWrapper();

    const selectReportedBy = await screen.getByText('Select Device...');
    await userEvent.click(selectReportedBy);

    expect(onPatrolReportedByChange).toHaveBeenCalledTimes(0);

    const reporterOption = await screen.getByAltText('Radio icon for Alex option');
    await userEvent.click(reporterOption);

    expect(onPatrolReportedByChange).toHaveBeenCalledTimes(1);
    expect(onPatrolReportedByChange.mock.calls[0][0].id).toBe('dba0e0a6-0083-41be-a0eb-99e956977748');
  });

  test('it should show the objective for patrols that already exist', async () => {
    renderPlanSectionWithWrapper({ patrolForm: overduePatrol });

    const objectiveInput = await screen.getByTestId('patrolDetailView-objectiveTextArea');

    expect(objectiveInput).toHaveTextContent('very ambitious objective');
  });

  test('triggers the onPatrolObjectiveChange callback when the user types an objective', async () => {
    renderPlanSectionWithWrapper();

    const objectiveInput = await screen.getByTestId('patrolDetailView-objectiveTextArea');
    await userEvent.click(objectiveInput);

    expect(onPatrolObjectiveChange).toHaveBeenCalledTimes(0);

    await userEvent.type(objectiveInput, 'Great objective');

    expect(onPatrolObjectiveChange).toHaveBeenCalled();
  });

  test('it should show the objective empty for new patrols', async () => {
    renderPlanSectionWithWrapper();

    const objectiveInput = await screen.getByTestId('patrolDetailView-objectiveTextArea');

    expect(objectiveInput).toHaveTextContent('');
  });

  test('it should show the start and end location inputs', async () => {
    renderPlanSectionWithWrapper();

    expect(await screen.getByTestId('patrolDetailView-startLocationSelect')).toBeDefined();
    expect(await screen.getByTestId('patrolDetailView-endLocationSelect')).toBeDefined();
  });

  test('triggers the onPatrolStartDateChange callback', async () => {
    renderPlanSectionWithWrapper();

    expect(onPatrolStartDateChange).not.toHaveBeenCalled();

    const startDatePicker = await screen.findByTestId('patrolDetailView-planSection-startDatePicker');
    const startDatePickerOpenCalendarButton = await within(startDatePicker).findByLabelText('Open calendar');
    await userEvent.click(startDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Friday, January 28th, 2022' }));

    expect(onPatrolStartDateChange).toHaveBeenCalled();
  });

  test('triggers the onPatrolStartDateChange callback when user changes auto start value', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const futurePatrol = {
      ...newPatrol,
      patrol_segments: [{
        ...newPatrol.patrol_segments[0],
        time_range: {
          ...newPatrol.patrol_segments[0].time_range,
          start_time: tomorrow,
        },
      }],
    };

    renderPlanSectionWithWrapper({ patrolForm: futurePatrol });

    expect(onPatrolStartDateChange).not.toHaveBeenCalled();

    const autoStartInput = await screen.findByTestId('patrol-is-auto-start');
    await userEvent.click(autoStartInput);

    expect(onPatrolStartDateChange).toHaveBeenCalled();
  });

  test('triggers the onPatrolEndDateChange callback', async () => {
    renderPlanSectionWithWrapper();

    expect(onPatrolEndDateChange).not.toHaveBeenCalled();

    const endDatePicker = await screen.findByTestId('patrolDetailView-planSection-endDatePicker');
    const endDatePickerOpenCalendarButton = await within(endDatePicker).findByLabelText('Open calendar');
    await userEvent.click(endDatePickerOpenCalendarButton);
    await userEvent.click(screen.getByRole('gridcell', { name: 'Choose Friday, January 28th, 2022' }));

    expect(onPatrolEndDateChange).toHaveBeenCalled();
  });

  test('triggers the onPatrolEndDateChange callback when user changes auto end value', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const futurePatrol = {
      ...newPatrol,
      patrol_segments: [{
        ...newPatrol.patrol_segments[0],
        time_range: {
          ...newPatrol.patrol_segments[0].time_range,
          end_time: tomorrow,
        },
      }],
    };

    renderPlanSectionWithWrapper({ patrolForm: futurePatrol });

    expect(onPatrolEndDateChange).not.toHaveBeenCalled();

    const autoEndInput = await screen.findByTestId('patrol-is-auto-end');
    await userEvent.click(autoEndInput);

    expect(onPatrolEndDateChange).toHaveBeenCalled();
  });

  test('updates user preferences when user changes auto end/start value for an existing patrol', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const futurePatrol = {
      ...newPatrol,
      patrol_segments: [{
        ...newPatrol.patrol_segments[0],
        time_range: {
          end_time: tomorrow,
          start_time: tomorrow,
        },
      }],
    };

    renderPlanSectionWithWrapper({ patrolForm: futurePatrol });

    const autoStartInput = await screen.findByTestId('patrol-is-auto-start');
    await userEvent.click(autoStartInput);

    const autoEndInput = await screen.findByTestId('patrol-is-auto-end');
    await userEvent.click(autoEndInput);

    const [, autoStartAction, autoEndAction] = mockedStore.getActions();

    expect(autoStartAction).toStrictEqual({ payload: { autoStartPatrols: true }, type: 'UPDATE_USER_PREFERENCES' });
    expect(autoEndAction).toStrictEqual({ payload: { autoEndPatrols: true }, type: 'UPDATE_USER_PREFERENCES' });
  });

  test('disables the auto-end checkbox when there is no end date set', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    renderPlanSectionWithWrapper({
      patrolForm: {
        ...newPatrol,
        patrol_segments: [{
          ...newPatrol.patrol_segments[0],
          time_range: {
            end_time: null,
            start_time: tomorrow,
          },
        }],
      }
    });

    expect(await screen.findByTestId('patrol-is-auto-end')).toBeDisabled();
  });

  test('allows the user to check auto-end checkbox when the end date is the same as the start date', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    renderPlanSectionWithWrapper({
      patrolForm: {
        ...newPatrol,
        patrol_segments: [{
          ...newPatrol.patrol_segments[0],
          time_range: {
            end_time: tomorrow,
            start_time: tomorrow,
          },
        }],
      }
    });

    const autoEndInput = await screen.findByTestId('patrol-is-auto-end');

    expect(autoEndInput).not.toBeDisabled();

    await userEvent.click(autoEndInput);
    const [, autoEndAction] = mockedStore.getActions();

    expect(autoEndAction).toStrictEqual({ payload: { autoEndPatrols: true }, type: 'UPDATE_USER_PREFERENCES' });
  });

  test('prevent updating user preferences when user changes auto end/start value for an existing', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const futurePatrol = {
      ...newPatrol,
      patrol_segments: [{
        ...newPatrol.patrol_segments[0],
        time_range: {
          end_time: tomorrow,
          start_time: tomorrow,
        },
      }],
      id: '123456'
    };

    renderPlanSectionWithWrapper({ patrolForm: futurePatrol });

    const autoStartInput = await screen.findByTestId('patrol-is-auto-start');
    await userEvent.click(autoStartInput);

    const autoEndInput = await screen.findByTestId('patrol-is-auto-end');
    await userEvent.click(autoEndInput);

    const [, autoStartAction, autoEndAction] = mockedStore.getActions();

    expect(autoStartAction).toBeUndefined();
    expect(autoEndAction).toBeUndefined();
  });

  test('disables end time picker while there is no end date', async () => {
    renderPlanSectionWithWrapper();

    const endTimePicker = await screen.findByTestId('patrolDetailView-planSection-endTimePicker');

    expect(endTimePicker).toHaveClass('disabled');
  });

  test('enables end time picker when there is an end date', async () => {
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const patrolForm = {
      ...newPatrol,
      patrol_segments: [{
        time_range: {
          start_time: tomorrow,
          end_time: today,
        }
      }]
    };
    renderPlanSectionWithWrapper({ patrolForm });

    const endTimePicker = await screen.findByTestId('patrolDetailView-planSection-endTimePicker');

    expect(endTimePicker).not.toHaveClass('disabled');
  });

  test('triggers the onPatrolStartLocationChange callback when the user chooses a location in map', async () => {
    renderPlanSectionWithWrapper();

    await userEvent.click(screen.getByLabelText('Start Location'));
    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    expect(onPatrolStartLocationChange).toHaveBeenCalledTimes(0);

    map.__test__.fireHandlers('click', { lngLat: { lng: 88, lat: 55 } });

    expect(onPatrolStartLocationChange).toHaveBeenCalledTimes(1);
    expect(onPatrolStartLocationChange).toHaveBeenCalledWith({ latitude: 55, longitude: 88 });
  });

  test('triggers the onPatrolEndLocationChange callback when the user chooses a location in map', async () => {
    renderPlanSectionWithWrapper();

    await userEvent.click(screen.getByLabelText('End Location'));
    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    expect(onPatrolEndLocationChange).toHaveBeenCalledTimes(0);

    map.__test__.fireHandlers('click', { lngLat: { lng: 88, lat: 55 } });

    expect(onPatrolEndLocationChange).toHaveBeenCalledTimes(1);
    expect(onPatrolEndLocationChange).toHaveBeenCalledWith({ latitude: 55, longitude: 88 });
  });

  test('it should show the placeholder for empty values', async () => {
    renderPlanSectionWithWrapper();

    expect(await screen.findByText('Start Location')).toBeDefined();
    expect(await screen.findByText('End Location')).toBeDefined();
  });

  describe('with a display time zone', () => {
    const patrolForm = {
      ...newPatrol,
      patrol_segments: [{
        scheduled_end: '2026-04-14T05:00:00Z',
        scheduled_start: '2026-04-13T23:00:00Z',
        time_range: { end_time: null, start_time: null },
      }],
    };

    beforeEach(() => {
      setDisplayTimeZone('America/Los_Angeles');
    });

    test('shows the start and the end of the patrol in the display time zone', async () => {
      renderPlanSectionWithWrapper({ patrolForm });

      const startDatePicker = await screen.findByTestId('patrolDetailView-planSection-startDatePicker');
      const startTimePicker = await screen.findByTestId('patrolDetailView-planSection-startTimePicker');
      const endTimePicker = await screen.findByTestId('patrolDetailView-planSection-endTimePicker');

      expect(within(startDatePicker).getByTestId('datePicker-input')).toHaveValue('2026-04-13');
      expect(within(startTimePicker).getByTestId('timePicker-input')).toHaveValue('16:00');
      expect(within(endTimePicker).getByTestId('timePicker-input')).toHaveValue('22:00');
    });

    test('starts the end time options at the start time when both fall on the same day', async () => {
      renderPlanSectionWithWrapper({ patrolForm });

      const endTimePicker = await screen.findByTestId('patrolDetailView-planSection-endTimePicker');
      await userEvent.click(within(endTimePicker).getByLabelText('Open time options'));
      const firstOption = within(await screen.findByTestId('timePicker-optionsList')).getAllByRole('option')[0];

      expect(firstOption).toHaveTextContent('04:00 PM');
      expect(firstOption).toHaveTextContent('0m');
    });

    test('reads the start time picked as a time in the display time zone', async () => {
      renderPlanSectionWithWrapper({ patrolForm });

      const startTimePicker = await screen.findByTestId('patrolDetailView-planSection-startTimePicker');
      await userEvent.click(within(startTimePicker).getByLabelText('Open time options'));
      await userEvent.click(within(await screen.findByTestId('timePicker-optionsList')).getAllByRole('option')[2]);

      expect(onPatrolStartDateChange.mock.calls[0][0].toISOString()).toBe('2026-04-13T07:30:00.000Z');
    });
  });
});
