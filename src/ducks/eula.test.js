import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import eulaReducer, {
  ACCEPT_EULA_API_URL,
  acceptEula,
  EULA_API_URL,
  FETCH_EULA_SUCCESS,
  fetchEula,
  INITIAL_STATE,
} from './eula';

const EULA = { eula_url: 'https://example.com/eula.pdf', id: 'eula1', version: '1.0' };

const server = setupServer(
  http.get(EULA_API_URL, () => HttpResponse.json({ data: EULA })),
  http.post(ACCEPT_EULA_API_URL, () => HttpResponse.json({ data: {} })),
);

describe('ducks - eula', () => {
  beforeAll(() => server.listen());

  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    server.resetHandlers();
    jest.restoreAllMocks();
  });

  afterAll(() => server.close());

  describe('fetchEula', () => {
    test('stores the active EULA', async () => {
      const dispatch = jest.fn();

      await fetchEula()(dispatch);

      expect(dispatch).toHaveBeenCalledWith({ payload: EULA, type: FETCH_EULA_SUCCESS });
    });

    test('rejects when the EULA fails to load', async () => {
      server.use(http.get(EULA_API_URL, () => new HttpResponse(null, { status: 500 })));
      const dispatch = jest.fn();

      await expect(fetchEula()(dispatch)).rejects.toThrow();
      expect(dispatch).not.toHaveBeenCalled();
    });
  });

  describe('acceptEula', () => {
    test('sends the acceptance', async () => {
      let requestBody;
      server.use(http.post(ACCEPT_EULA_API_URL, async ({ request }) => {
        requestBody = await request.json();

        return HttpResponse.json({ data: {} });
      }));

      await acceptEula({ accept: true, eula: 'eula1', user: 'user1' })(jest.fn());

      expect(requestBody).toEqual({ accept: true, eula: 'eula1', user: 'user1' });
    });

    test('rejects when the acceptance fails', async () => {
      server.use(http.post(ACCEPT_EULA_API_URL, () => new HttpResponse(null, { status: 403 })));

      await expect(acceptEula({ accept: true, eula: 'eula1', user: 'user1' })(jest.fn())).rejects.toThrow();
    });
  });

  describe('eulaReducer', () => {
    test('returns the initial state', () => {
      expect(eulaReducer(undefined, {})).toEqual(INITIAL_STATE);
    });

    test('replaces the state with a fetched EULA', () => {
      expect(eulaReducer(INITIAL_STATE, { payload: EULA, type: FETCH_EULA_SUCCESS })).toEqual(EULA);
    });
  });
});
