import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { acceptEula, fetchEula } from '../../ducks/eula';
import { act, render, screen, waitFor } from '../../test-utils';
import { APP_ROUTES } from '../../constants/routes';
import { clearAuth } from '../../ducks/auth';
import { fetchSignedInUser } from '../../ducks/user';
import { mockStore } from '../../__test-helpers/MockStore';
import { PRIVACY_NOTICE_URL } from '../../constants';
import { redirectToExternalUrl } from '../../utils/navigation';
import useNavigate from '../../hooks/useNavigate';

import EulaPage from './';

jest.mock('../../ducks/eula', () => ({
  ...jest.requireActual('../../ducks/eula'),
  acceptEula: jest.fn(),
  fetchEula: jest.fn(),
}));

jest.mock('../../ducks/auth', () => ({
  ...jest.requireActual('../../ducks/auth'),
  clearAuth: jest.fn(),
}));

jest.mock('../../ducks/user', () => ({
  ...jest.requireActual('../../ducks/user'),
  fetchSignedInUser: jest.fn(),
}));

jest.mock('../../hooks/useNavigate', () => jest.fn());

jest.mock('../../utils/navigation', () => ({
  ...jest.requireActual('../../utils/navigation'),
  redirectToExternalUrl: jest.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();

  return <div data-testid="location">{location.pathname}</div>;
};

describe('EulaPage', () => {
  let navigate, store, storeState;
  beforeEach(() => {
    navigate = jest.fn();

    clearAuth.mockImplementation(() => () => Promise.resolve());
    fetchEula.mockImplementation(() => () => Promise.resolve());
    acceptEula.mockImplementation(() => () => Promise.resolve());
    fetchSignedInUser.mockImplementation(() => () => Promise.resolve());
    redirectToExternalUrl.mockImplementation(() => {});
    useNavigate.mockImplementation(() => navigate);

    storeState = {
      data: {
        eula: { id: 'eula1', eula_url: 'https://example.com/eula.pdf', version: '1.0' },
        user: { id: 'user1', accepted_eula: false },
      },
    };
    store = mockStore(() => storeState);
  });

  afterEach(() => {
    document.cookie = 'routeAfterEulaAccepted=;path=/;expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    document.cookie = 'temporaryAccessToken=;path=/;expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const renderEulaPage = (initialEntries) => render(
    <Provider store={store}>
      <EulaPage />
      <LocationDisplay />
    </Provider>,
    { initialEntries },
  );

  const loadSignedInUser = (user) => act(() => {
    storeState = { ...storeState, data: { ...storeState.data, user } };
    store.dispatch({ type: 'TEST_LOAD_SIGNED_IN_USER' });
  });

  const acceptTheEula = async () => {
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
  };

  test('navigates to login when the post-accept session check fails, without redirecting into the app', async () => {
    fetchSignedInUser
      .mockImplementationOnce(() => () => Promise.resolve())
      .mockImplementationOnce(() => () => Promise.reject(new Error('session expired')));

    renderEulaPage([{ pathname: '/eula', state: { from: '/patrols' } }]);

    await acceptTheEula();

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ pathname: APP_ROUTES.LOGIN, search: '' });
    });
    expect(screen.getByTestId('location')).toHaveTextContent('/eula');
  });

  test('navigates back to the originally intended route when the post-accept session check succeeds', async () => {
    renderEulaPage([{ pathname: '/eula', state: { from: '/patrols' } }]);

    await acceptTheEula();

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/patrols');
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  test('sends the temporary access token from the admin redirect with every EULA request', async () => {
    document.cookie = 'temporaryAccessToken=temporary-token;path=/';
    const temporaryAuthConfig = { headers: { Authorization: 'Bearer temporary-token' } };

    renderEulaPage();

    await acceptTheEula();

    await waitFor(() => {
      expect(fetchSignedInUser).toHaveBeenCalledTimes(2);
    });
    expect(fetchSignedInUser).toHaveBeenNthCalledWith(1, temporaryAuthConfig);
    expect(fetchSignedInUser).toHaveBeenNthCalledWith(2, temporaryAuthConfig);
    expect(fetchEula).toHaveBeenCalledWith(temporaryAuthConfig);
    expect(acceptEula).toHaveBeenCalledWith({ accept: true, eula: 'eula1', user: 'user1' }, temporaryAuthConfig);
  });

  test('deletes the admin redirect cookies before returning to the admin', async () => {
    document.cookie = 'routeAfterEulaAccepted=/admin/;path=/';
    document.cookie = 'temporaryAccessToken=temporary-token;path=/';

    renderEulaPage();

    await acceptTheEula();

    await waitFor(() => {
      expect(redirectToExternalUrl).toHaveBeenCalledWith('/admin/');
    });
    expect(document.cookie).not.toContain('temporaryAccessToken');
    expect(document.cookie).not.toContain('routeAfterEulaAccepted');
  });

  test('logs the user out of the admin when they cancel from the admin redirect', async () => {
    document.cookie = 'routeAfterEulaAccepted=/admin/;path=/';

    renderEulaPage();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(redirectToExternalUrl).toHaveBeenCalledWith('/admin/logout/');
    expect(document.cookie).not.toContain('routeAfterEulaAccepted');
  });

  test('does not send the user to login while the admin logout loads after they cancel', async () => {
    document.cookie = 'routeAfterEulaAccepted=/admin/;path=/';

    renderEulaPage();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    loadSignedInUser({});

    expect(screen.getByTestId('location')).not.toHaveTextContent(APP_ROUTES.LOGIN);
  });

  test('tells the user when the EULA fails to load', async () => {
    fetchEula.mockImplementation(() => () => Promise.reject(new Error('EULA unavailable')));
    storeState.data.eula = {};

    renderEulaPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('The EULA couldn\'t be loaded.');
  });

  test('loads the EULA again and moves focus to its checkbox when the user retries a failed load', async () => {
    fetchEula.mockImplementationOnce(() => () => Promise.reject(new Error('EULA unavailable')));
    storeState.data.eula = {};

    renderEulaPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(fetchEula).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('checkbox')).toHaveFocus();
  });

  test('keeps telling the user the EULA failed to load when a retry fails too', async () => {
    fetchEula.mockImplementation(() => () => Promise.reject(new Error('EULA unavailable')));
    storeState.data.eula = {};

    renderEulaPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(fetchEula).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert')).toHaveTextContent('The EULA couldn\'t be loaded.');
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveFocus();
  });

  test('announces the load error again when a retry fails too', async () => {
    fetchEula.mockImplementation(() => () => Promise.reject(new Error('EULA unavailable')));
    storeState.data.eula = {};

    renderEulaPage();

    const loadErrorMessage = await screen.findByText('The EULA couldn\'t be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(screen.getByText('The EULA couldn\'t be loaded.')).not.toBe(loadErrorMessage);
    });
  });

  test('does not load the EULA again while a retry is still loading', async () => {
    let rejectRetry;
    fetchEula
      .mockImplementationOnce(() => () => Promise.reject(new Error('EULA unavailable')))
      .mockImplementationOnce(() => () => new Promise((_, reject) => {
        rejectRetry = reject;
      }));
    storeState.data.eula = {};

    renderEulaPage();

    const retryButton = await screen.findByRole('button', { name: 'Try again' });
    await userEvent.click(retryButton);
    await userEvent.click(retryButton);

    expect(fetchEula).toHaveBeenCalledTimes(2);
    expect(retryButton).toHaveAttribute('aria-disabled', 'true');

    await act(() => rejectRetry(new Error('EULA unavailable')));
  });

  test('does not show the load error when the EULA is already loaded', async () => {
    fetchEula.mockImplementation(() => () => Promise.reject(new Error('EULA unavailable')));

    renderEulaPage();

    await waitFor(() => {
      expect(fetchEula).toHaveBeenCalled();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
  });

  test('does not let the user accept until the EULA loads', async () => {
    storeState.data.eula = {};

    renderEulaPage();

    await userEvent.click(screen.getByRole('checkbox'));

    expect(screen.getByRole('button', { name: 'Accept' })).toBeDisabled();
  });

  test('shows the EULA dialog once a user who has not accepted it loads after the page opens', () => {
    storeState.data.user = {};

    renderEulaPage();

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    loadSignedInUser({ id: 'user1', accepted_eula: false });

    expect(screen.getByRole('checkbox')).toBeVisible();
  });

  test('replaces the EULA page with the app root when a user who accepted it loads after the page opens', () => {
    storeState.data.user = {};

    renderEulaPage();

    loadSignedInUser({ id: 'user1', accepted_eula: true });

    expect(navigate).toHaveBeenCalledWith(APP_ROUTES.ROOT, { replace: true });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  test('replaces the EULA page with the originally intended route when the user already accepted it', () => {
    storeState.data.user = { id: 'user1', accepted_eula: true };

    renderEulaPage([{ pathname: '/eula', state: { from: '/patrols' } }]);

    expect(navigate).toHaveBeenCalledWith('/patrols', { replace: true });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  test('replaces the EULA page with the app root on a site that requires no EULA', () => {
    storeState.data.user = { id: 'user1' };

    renderEulaPage();

    expect(navigate).toHaveBeenCalledWith(APP_ROUTES.ROOT, { replace: true });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  test('returns a user who already accepted the EULA to the admin, without its redirect cookies', () => {
    document.cookie = 'routeAfterEulaAccepted=/admin/;path=/';
    document.cookie = 'temporaryAccessToken=temporary-token;path=/';
    storeState.data.user = { id: 'user1', accepted_eula: true };

    renderEulaPage();

    expect(redirectToExternalUrl).toHaveBeenCalledWith('/admin/');
    expect(navigate).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('temporaryAccessToken');
    expect(document.cookie).not.toContain('routeAfterEulaAccepted');
  });

  test('does not navigate back when the user reloads as accepted after accepting the EULA', async () => {
    renderEulaPage([{ pathname: '/eula', state: { from: '/patrols' } }]);

    loadSignedInUser({ id: 'user1', accepted_eula: true });
    await acceptTheEula();

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/patrols');
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  test('shows the upcoming privacy notice before January 1, 2027', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 31, 23, 59));

    renderEulaPage();

    expect(screen.getByText(/Privacy Notice takes effect on January 1, 2027/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Privacy Notice' })).toHaveAttribute('href', PRIVACY_NOTICE_URL);
  });

  test('shows the privacy notice heading sentence in bold', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 2));

    renderEulaPage();

    expect(screen.getByText('We’re updating our Privacy Notice.', { selector: 'strong' })).toBeVisible();
  });

  test('shows the privacy notice below the EULA acceptance checkbox', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 2));

    renderEulaPage();

    expect(screen.getByRole('checkbox').compareDocumentPosition(screen.getByText(/Privacy Notice takes effect/)))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  test('shows the effective privacy notice from January 1, 2027', () => {
    jest.useFakeTimers().setSystemTime(new Date(2027, 0, 1));

    renderEulaPage();

    expect(screen.getByText(/Privacy Notice took effect on January 1, 2027/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Privacy Notice' })).toHaveAttribute('href', PRIVACY_NOTICE_URL);
  });

  test('shows the effective privacy notice through March 1, 2027', () => {
    jest.useFakeTimers().setSystemTime(new Date(2027, 2, 1, 23, 59));

    renderEulaPage();

    expect(screen.getByText(/Privacy Notice took effect on January 1, 2027/)).toBeVisible();
  });

  test('links to the EULA for the browser to open rather than download', () => {
    renderEulaPage();

    const eulaLink = screen.getByRole('link', { name: 'click here and read our EULA' });
    expect(eulaLink).toHaveAttribute('href', 'https://example.com/eula.pdf');
    expect(eulaLink).not.toHaveAttribute('download');
  });

  test('does not show the privacy notice from March 2, 2027', () => {
    jest.useFakeTimers().setSystemTime(new Date(2027, 2, 2));

    renderEulaPage();

    expect(screen.getByRole('link', { name: 'click here and read our EULA' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Privacy Notice' })).not.toBeInTheDocument();
  });
});
