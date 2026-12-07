import { Provider } from 'react-redux';
import ReactGA4 from 'react-ga4';
import userEvent from '@testing-library/user-event';

import { render, screen, within } from '../../../../../test-utils';
import { DEFAULT_SHOW_NAMES_IN_MAP_CONFIG } from '../../../../../constants';
import { MAP_INTERACTION_CATEGORY } from '../../../../../utils/analytics';
import { mockStore } from '../../../../../__test-helpers/MockStore';
import { toggleDisplayUserLocation, toggleMapNamesState } from '../../../../../ducks/map-ui';

import MapMarkersFieldSet from './';

jest.mock('../../../../../ducks/map-ui', () => ({
  ...jest.requireActual('../../../../../ducks/map-ui'),
  toggleDisplayUserLocation: jest.fn(),
  toggleMapNamesState: jest.fn(),
}));

describe('SideBar - SettingsPane - MapTab - MainMapSettingsView - MapMarkersFieldSet', () => {
  let store;
  beforeEach(() => {
    toggleDisplayUserLocation.mockImplementation(() => () => {});
    toggleMapNamesState.mockImplementation(() => () => {});

    store = {
      data: {},
      view: {
        showMapNames: DEFAULT_SHOW_NAMES_IN_MAP_CONFIG,
        showUserLocation: true,
        userLocation: null,
      },
    };
  });

  const renderMapMarkersFieldSet = (props, overrideStore) => render(
    <Provider store={mockStore({ ...store, ...overrideStore })}>
      <MapMarkersFieldSet {...props} />
    </Provider>
  );

  test('shows the marker names all checkbox as indeterminate if the marker names are partially checked', async () => {
    renderMapMarkersFieldSet();

    expect(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'All' }).indeterminate
    ).toBe(true);
  });

  test('updates the marker names all setting when user interacts with its checkbox', async () => {
    renderMapMarkersFieldSet();

    expect(toggleMapNamesState).not.toHaveBeenCalled();

    await userEvent.click(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'All' })
    );

    expect(toggleMapNamesState).toHaveBeenCalledTimes(1);
    expect(toggleMapNamesState).toHaveBeenCalledWith({
      event_symbols: { key: 'reports', enabled: true },
      patrol_symbols: { key: 'patrols', enabled: true },
      'spatial-features-labels': { key: 'features', enabled: true },
      static_sensor: { key: 'stationary_subjects', enabled: true },
      'subject-symbol-layer': { key: 'subjects', enabled: true },
    });
  });

  test.each([
    ['Features', 'spatial-features-labels', 'Check \'Marker names\' checkbox'],
    ['Subjects', 'subject-symbol-layer', 'Uncheck \'Marker names\' checkbox'],
  ])('tracks the %s marker names checkbox with a short action and its key as the label', async (name, label, action) => {
    jest.spyOn(ReactGA4, 'event').mockImplementation(() => {});
    renderMapMarkersFieldSet();

    await userEvent.click(
      within(screen.getByRole('group', { name: 'Show names on map markers for' })).getByRole('checkbox', { name })
    );

    expect(ReactGA4.event).toHaveBeenCalledWith({ action, category: MAP_INTERACTION_CATEGORY, label });
    expect(action.length).toBeLessThanOrEqual(40);
  });

  test('shows the marker names all checkbox as indeterminate if only the features names are unchecked', () => {
    renderMapMarkersFieldSet(undefined, {
      view: {
        ...store.view,
        showMapNames: {
          ...DEFAULT_SHOW_NAMES_IN_MAP_CONFIG,
          static_sensor: { key: 'stationary_subjects', enabled: true },
        },
      },
    });

    const markerNamesGroup = screen.getByRole('group', { name: 'Show names on map markers for' });

    expect(within(markerNamesGroup).getByRole('checkbox', { name: 'All' })).not.toBeChecked();
    expect(within(markerNamesGroup).getByRole('checkbox', { name: 'All' })).toHaveAttribute('aria-checked', 'mixed');
  });

  test('shows the marker names features checkbox unchecked by default', () => {
    renderMapMarkersFieldSet();

    expect(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'Features' })
    ).not.toBeChecked();
  });

  test('updates the marker names features setting when user interacts with its checkbox', async () => {
    renderMapMarkersFieldSet();

    expect(toggleMapNamesState).not.toHaveBeenCalled();

    await userEvent.click(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'Features' })
    );

    expect(toggleMapNamesState).toHaveBeenCalledTimes(1);
    expect(toggleMapNamesState).toHaveBeenCalledWith({
      event_symbols: { key: 'reports', enabled: true },
      patrol_symbols: { key: 'patrols', enabled: true },
      'spatial-features-labels': { key: 'features', enabled: true },
      static_sensor: { key: 'stationary_subjects', enabled: false },
      'subject-symbol-layer': { key: 'subjects', enabled: true },
    });
  });

  test('updates the marker names subjects setting when user interacts with its checkbox', async () => {
    renderMapMarkersFieldSet();

    expect(toggleMapNamesState).not.toHaveBeenCalled();

    await userEvent.click(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'Subjects' })
    );

    expect(toggleMapNamesState).toHaveBeenCalledTimes(1);
    expect(toggleMapNamesState).toHaveBeenCalledWith({
      event_symbols: { key: 'reports', enabled: true },
      patrol_symbols: { key: 'patrols', enabled: true },
      'spatial-features-labels': { key: 'features', enabled: false },
      static_sensor: { key: 'stationary_subjects', enabled: false },
      'subject-symbol-layer': { key: 'subjects', enabled: false },
    });
  });

  test('updates the marker names stationary subjects setting when user interacts with its checkbox', async () => {
    renderMapMarkersFieldSet();

    expect(toggleMapNamesState).not.toHaveBeenCalled();

    await userEvent.click(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'Stationary Subjects' })
    );

    expect(toggleMapNamesState).toHaveBeenCalledTimes(1);
    expect(toggleMapNamesState).toHaveBeenCalledWith({
      event_symbols: { key: 'reports', enabled: true },
      patrol_symbols: { key: 'patrols', enabled: true },
      'spatial-features-labels': { key: 'features', enabled: false },
      static_sensor: { key: 'stationary_subjects', enabled: true },
      'subject-symbol-layer': { key: 'subjects', enabled: true },
    });
  });

  test('updates the marker names events setting when user interacts with its checkbox', async () => {
    renderMapMarkersFieldSet();

    expect(toggleMapNamesState).not.toHaveBeenCalled();

    await userEvent.click(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'Events' })
    );

    expect(toggleMapNamesState).toHaveBeenCalledTimes(1);
    expect(toggleMapNamesState).toHaveBeenCalledWith({
      event_symbols: { key: 'reports', enabled: false },
      patrol_symbols: { key: 'patrols', enabled: true },
      'spatial-features-labels': { key: 'features', enabled: false },
      static_sensor: { key: 'stationary_subjects', enabled: false },
      'subject-symbol-layer': { key: 'subjects', enabled: true },
    });
  });

  test('updates the marker names patrols setting when user interacts with its checkbox', async () => {
    renderMapMarkersFieldSet();

    expect(toggleMapNamesState).not.toHaveBeenCalled();

    await userEvent.click(
      within(
        screen.getByRole('group', { name: 'Show names on map markers for' })
      ).getByRole('checkbox', { name: 'Patrols' })
    );

    expect(toggleMapNamesState).toHaveBeenCalledTimes(1);
    expect(toggleMapNamesState).toHaveBeenCalledWith({
      event_symbols: { key: 'reports', enabled: true },
      patrol_symbols: { key: 'patrols', enabled: false },
      'spatial-features-labels': { key: 'features', enabled: false },
      static_sensor: { key: 'stationary_subjects', enabled: false },
      'subject-symbol-layer': { key: 'subjects', enabled: true },
    });
  });

  test('does not change the persisted marker names setting in the store', () => {
    const showMapNames = { ...DEFAULT_SHOW_NAMES_IN_MAP_CONFIG, _persist: { rehydrated: true, version: -1 } };

    renderMapMarkersFieldSet(undefined, { view: { ...store.view, showMapNames } });

    expect(showMapNames).toHaveProperty('_persist');
    expect(within(
      screen.getByRole('group', { name: 'Show names on map markers for' })
    ).getAllByRole('checkbox')).toHaveLength(Object.keys(DEFAULT_SHOW_NAMES_IN_MAP_CONFIG).length + 1);
  });

  test('does not show the show user location checkbox if user location is not provided', async () => {
    renderMapMarkersFieldSet();

    expect(screen.queryByRole('checkbox', { name: 'Show my current location' })).toBeNull();
  });

  test('shows the show user location checkbox if user location is provided', async () => {
    store.view.userLocation = {};
    renderMapMarkersFieldSet();

    expect(screen.getByRole('checkbox', { name: 'Show my current location' })).toBeVisible();
  });

  test('updates the show user location setting when user interacts with its checkbox', async () => {
    store.view.userLocation = {};
    renderMapMarkersFieldSet();

    expect(toggleDisplayUserLocation).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show my current location' }));

    expect(toggleDisplayUserLocation).toHaveBeenCalledTimes(1);
  });
});
