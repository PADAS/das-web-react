import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { createMapMock } from '../../../../__test-helpers/mocks';
import { epsg5367 } from '../../../../__test-helpers/fixtures/location';
import { GPS_FORMATS } from '../../../../utils/location';
import { MapContext } from '../../../../MapContext';
import { mockStore } from '../../../../__test-helpers/MockStore';
import { render, screen } from '../../../../test-utils';

import Overview from './';

describe('SideBar - SubjectsManager - SubjectOverview - Overview', () => {
  let map, store, subject;

  beforeEach(() => {
    map = createMapMock();
    store = {
      view: {
        coordinateReferenceSystems: {
          selectedCoordinateRepresentations: Object.values(GPS_FORMATS),
          storedSystems: [],
        },
        sideBar: { isNavigationMenuExpanded: false },
        userPreferences: { gpsFormat: GPS_FORMATS.DEG },
      },
    };
    subject = {
      device_status_properties: [
        { default: true, label: 'battery', units: '%', value: 80 },
        { default: false, label: 'mode', units: '', value: 'active' },
      ],
      id: 'najin',
      last_position: {
        geometry: { coordinates: [36.8, -1.3], type: 'Point' },
        properties: { coordinateProperties: { time: '2026-11-02T21:58:00Z' } },
      },
      name: 'Najin',
    };
  });

  const renderOverview = () => render(
    <Provider store={mockStore(store)}>
      <MapContext.Provider value={map}>
        <Overview subject={subject} />
      </MapContext.Provider>
    </Provider>
  );

  const readFields = () => Object.fromEntries(
    [...screen.getByRole('region', { name: 'Status' }).querySelectorAll('dt')]
      .map((label) => [label.textContent, label.nextElementSibling.textContent])
  );

  test('shows when and where the subject was last updated in its status', () => {
    renderOverview();

    expect(readFields()['Last update']).toMatch(/^02 Nov 26 21:58.*-1\.300000°, 36\.800000°/);
  });

  test('describes a location outside the area of the chosen coordinate system as shown in degrees', () => {
    store.view.coordinateReferenceSystems.storedSystems = [epsg5367];
    store.view.userPreferences.gpsFormat = '5367';
    renderOverview();

    expect(screen.getByText('-1.300000°, 36.800000°')).toHaveAccessibleDescription(
      'Location is displayed in DEG format. EPSG:5367 CR05 / CRTM05 is not supported at this location.'
    );
  });

  test('does not describe a location inside the area of the chosen coordinate system', () => {
    renderOverview();

    expect(screen.getByText('-1.300000°, 36.800000°')).not.toHaveAccessibleDescription();
  });

  test('shows only the time of the last update when the subject has no position', () => {
    subject.last_position.geometry = null;
    renderOverview();

    expect(readFields()['Last update']).toBe('02 Nov 26 21:58');
    expect(screen.queryByRole('button', { name: 'Jump to the location' })).not.toBeInTheDocument();
  });

  test('shows only the time of the last update when DAS marks the position as none, at 0, 0', () => {
    subject.last_position.geometry.coordinates = [0, 0];
    renderOverview();

    expect(readFields()['Last update']).toBe('02 Nov 26 21:58');
    expect(screen.queryByRole('button', { name: 'Jump to the location' })).not.toBeInTheDocument();
  });

  test('shows an empty last update when the subject has never reported', () => {
    subject.last_position = null;
    renderOverview();

    expect(readFields()['Last update']).toBe('-');
  });

  test('shows the latest readings of the device of the subject, with their units', () => {
    renderOverview();

    expect(readFields()).toEqual(expect.objectContaining({ battery: '80 %', mode: 'active' }));
  });

  test('shows only the last update when the device reports no readings', () => {
    subject.device_status_properties = [];
    renderOverview();

    expect(Object.keys(readFields())).toEqual(['Last update']);
  });

  test('jumps to the location of the subject', async () => {
    renderOverview();

    await userEvent.click(screen.getByRole('button', { name: 'Jump to the location' }));

    expect(map.easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: [36.8, -1.3] }));
  });

  test('copies the coordinates of the location of the subject', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    window.navigator.clipboard = { writeText };
    renderOverview();

    await userEvent.click(screen.getByRole('button', { name: 'Copy the location coordinates' }));

    expect(writeText).toHaveBeenCalledWith('-1.300000°, 36.800000°');
  });
});
