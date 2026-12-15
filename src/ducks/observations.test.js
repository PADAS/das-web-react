import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import { mockStore } from '../__test-helpers/MockStore';
import { resetGlobalState } from '../reducers/global-resettable';
import { SORT_DIRECTION } from '../constants';

import {
  FETCH_SOURCE_PROVIDERS_SUCCESS,
  fetchSourceProviders,
  fetchSubjectObservationsPage,
  INITIAL_SOURCE_PROVIDERS_STATE,
  OBSERVATIONS_API_URL,
  SOURCE_PROVIDERS_API_URL,
  sourceProvidersReducer,
} from './observations';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  jest.restoreAllMocks();
  server.resetHandlers();
});
afterAll(() => server.close());

describe('fetchSubjectObservationsPage', () => {
  let searchParams;

  beforeEach(() => {
    searchParams = null;

    server.use(http.get(OBSERVATIONS_API_URL, ({ request }) => {
      searchParams = new URL(request.url).searchParams;

      return HttpResponse.json({ data: { count: 1, next: null, results: [{ id: 'observation-id' }] } });
    }));
  });

  test('requests a page of the observations of the subject, most recent first', async () => {
    const page = await mockStore({}).dispatch(fetchSubjectObservationsPage('subject-id', { page: 3 }));

    expect(page.results).toEqual([{ id: 'observation-id' }]);
    expect(searchParams.get('subject_id')).toBe('subject-id');
    expect(searchParams.get('page')).toBe('3');
    expect(searchParams.get('page_size')).toBe('25');
    expect(searchParams.get('sort_by')).toBe('-recorded_at');
  });

  test('includes the observations without a position', async () => {
    await mockStore({}).dispatch(fetchSubjectObservationsPage('subject-id', { page: 1 }));

    expect(searchParams.get('include_empty_location')).toBe('true');
  });

  test('requests the oldest first', async () => {
    await mockStore({})
      .dispatch(fetchSubjectObservationsPage('subject-id', { page: 1, sortDirection: SORT_DIRECTION.up }));

    expect(searchParams.get('sort_by')).toBe('recorded_at');
  });

  test('requests only the observations within a date range', async () => {
    await mockStore({}).dispatch(fetchSubjectObservationsPage('subject-id', {
      page: 1,
      since: '2026-11-01T00:00:00.000Z',
      until: '2026-11-02T00:00:00.000Z',
    }));

    expect(searchParams.get('since')).toBe('2026-11-01T00:00:00.000Z');
    expect(searchParams.get('until')).toBe('2026-11-02T00:00:00.000Z');
  });

  test('requests the observations of any date without a date range', async () => {
    await mockStore({}).dispatch(fetchSubjectObservationsPage('subject-id', { page: 1, since: null, until: null }));

    expect(searchParams.has('since')).toBe(false);
    expect(searchParams.has('until')).toBe(false);
  });

  test('rejects and warns when the request fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    server.use(http.get(OBSERVATIONS_API_URL, () => new HttpResponse(null, { status: 500 })));

    await expect(mockStore({}).dispatch(fetchSubjectObservationsPage('subject-id', { page: 1 }))).rejects.toThrow();
    expect(console.warn).toHaveBeenCalledWith('error fetching the observations of a subject', expect.anything());
  });

  test('rejects without a warning when the request is cancelled', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const abortController = new AbortController();
    abortController.abort();

    await expect(mockStore({})
      .dispatch(fetchSubjectObservationsPage('subject-id', { page: 1, signal: abortController.signal })))
      .rejects.toThrow();
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('fetchSourceProviders', () => {
  let searchParams;

  beforeEach(() => {
    searchParams = null;

    server.use(http.get(SOURCE_PROVIDERS_API_URL, ({ request }) => {
      searchParams = new URL(request.url).searchParams;

      return HttpResponse.json({
        data: { count: 1, next: null, results: [{ display_name: 'ER Track', provider_key: 'and-mobile' }] },
      });
    }));
  });

  test('requests every source provider in one page and stores them', async () => {
    const store = mockStore({});

    await store.dispatch(fetchSourceProviders());

    expect(store.getActions()).toEqual([{
      payload: [{ display_name: 'ER Track', provider_key: 'and-mobile' }],
      type: FETCH_SOURCE_PROVIDERS_SUCCESS,
    }]);
    expect(searchParams.get('page_size')).toBe('4000');
  });

  test('rejects and warns when the request fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    server.use(http.get(SOURCE_PROVIDERS_API_URL, () => new HttpResponse(null, { status: 500 })));

    await expect(mockStore({}).dispatch(fetchSourceProviders())).rejects.toThrow();
    expect(console.warn).toHaveBeenCalledWith('error fetching the source providers', expect.anything());
  });

  test('stores no source providers when the user may not view them, so they are not requested again', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    server.use(http.get(SOURCE_PROVIDERS_API_URL, () => new HttpResponse(null, { status: 403 })));
    const store = mockStore({});

    await store.dispatch(fetchSourceProviders());

    expect(store.getActions()).toEqual([{ payload: [], type: FETCH_SOURCE_PROVIDERS_SUCCESS }]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  test('rejects without a warning when the request is cancelled', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const abortController = new AbortController();
    abortController.abort();

    await expect(mockStore({}).dispatch(fetchSourceProviders({ signal: abortController.signal }))).rejects.toThrow();
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('sourceProvidersReducer', () => {
  const sourceProviders = [{ display_name: 'ER Track', provider_key: 'and-mobile' }];

  test('stores the source providers once they load', () => {
    expect(sourceProvidersReducer(INITIAL_SOURCE_PROVIDERS_STATE, {
      payload: sourceProviders,
      type: FETCH_SOURCE_PROVIDERS_SUCCESS,
    })).toBe(sourceProviders);
  });

  test('clears the source providers when the user signs out', () => {
    expect(sourceProvidersReducer(sourceProviders, resetGlobalState())).toBe(INITIAL_SOURCE_PROVIDERS_STATE);
  });
});
