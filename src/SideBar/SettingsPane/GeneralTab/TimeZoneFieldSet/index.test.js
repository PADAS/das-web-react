import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';

import getWindowLocation from '../../../../utils/getWindowLocation';
import { mockStore } from '../../../../__test-helpers/MockStore';
import persistor from '../../../../persistor';
import { render, screen, waitFor } from '../../../../test-utils';
import { updateUserPreferences } from '../../../../ducks/user-preferences';

import TimeZoneFieldSet from './';

jest.mock('../../../../ducks/user-preferences', () => ({
  ...jest.requireActual('../../../../ducks/user-preferences'),
  updateUserPreferences: jest.fn(),
}));
jest.mock('../../../../persistor', () => ({ flush: jest.fn() }));
jest.mock('../../../../utils/getWindowLocation', () => jest.fn());

describe('SideBar - SettingsPane - GeneralTab - TimeZoneFieldSet', () => {
  let reload, store;
  beforeEach(() => {
    reload = jest.fn();
    getWindowLocation.mockImplementation(() => ({ reload }));
    persistor.flush.mockResolvedValue();
    updateUserPreferences.mockImplementation(() => () => {});

    store = {
      data: {},
      view: {
        systemConfig: { serverTimeZoneName: 'America/Los_Angeles' },
        userPreferences: { displayTimeZone: null },
      },
    };
  });

  const renderTimeZoneFieldSet = (overrideStore = {}) => render(
    <Provider store={mockStore({ ...store, ...overrideStore })}>
      <TimeZoneFieldSet />
    </Provider>
  );

  test('does not render when neither the site time zone nor a saved one is known', () => {
    renderTimeZoneFieldSet({
      view: { systemConfig: { serverTimeZoneName: null }, userPreferences: { displayTimeZone: null } },
    });

    expect(screen.queryByRole('group', { name: 'Time zone' })).not.toBeInTheDocument();
  });

  test('shows the browser time zone in the description', () => {
    renderTimeZoneFieldSet();

    expect(screen.getByRole('group', { name: 'Time zone' })).toHaveAccessibleDescription(
      'Dates and times show in this browser\'s time zone (UTC) unless you choose the site\'s. '
        + 'The page reloads to apply the change.'
    );
  });

  test('shows the site time zone unchecked while dates follow the browser', () => {
    renderTimeZoneFieldSet();

    expect(screen.getByRole('checkbox', { name: 'Use the site\'s time zone (America/Los_Angeles)' })).not.toBeChecked();
  });

  test('shows the saved time zone checked even when the site time zone is unknown', () => {
    renderTimeZoneFieldSet({
      view: { systemConfig: { serverTimeZoneName: null }, userPreferences: { displayTimeZone: 'Africa/Nairobi' } },
    });

    expect(screen.getByRole('checkbox', { name: 'Use the site\'s time zone (Africa/Nairobi)' })).toBeChecked();
  });

  test('saves the site time zone and reloads the page when the user checks the checkbox', async () => {
    renderTimeZoneFieldSet();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Use the site\'s time zone (America/Los_Angeles)' }));

    expect(updateUserPreferences).toHaveBeenCalledWith({ displayTimeZone: 'America/Los_Angeles' });
    expect(persistor.flush).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  test('clears the saved time zone and reloads the page when the user unchecks the checkbox', async () => {
    renderTimeZoneFieldSet({
      view: {
        systemConfig: { serverTimeZoneName: 'America/Los_Angeles' },
        userPreferences: { displayTimeZone: 'America/Los_Angeles' },
      },
    });

    await userEvent.click(screen.getByRole('checkbox', { name: 'Use the site\'s time zone (America/Los_Angeles)' }));

    expect(updateUserPreferences).toHaveBeenCalledWith({ displayTimeZone: null });
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  test('reloads the page only once the preferences are written to storage', async () => {
    let resolveFlush;
    persistor.flush.mockReturnValue(new Promise((resolve) => {
      resolveFlush = resolve;
    }));
    renderTimeZoneFieldSet();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Use the site\'s time zone (America/Los_Angeles)' }));

    expect(reload).not.toHaveBeenCalled();

    resolveFlush();

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  test('reloads the page even when the preferences cannot be written to storage', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    persistor.flush.mockRejectedValue(new Error('Quota exceeded'));
    renderTimeZoneFieldSet();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Use the site\'s time zone (America/Los_Angeles)' }));

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
