import axios, { AxiosError } from 'axios';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';
import { thunk } from 'redux-thunk';
import { waitFor } from '@testing-library/react';

import { resetGlobalState } from '../reducers/global-resettable';

import {
  FEATURE_API_URL,
  FEATURE_REQUEST_TIMEOUT_MS,
  FEATURESET_API_URL,
  featureSetsReducer,
  featureSetsStatusReducer,
  featureStoreReducer,
  fetchFeature,
  fetchFeaturesets,
  INITIAL_FEATURE_SETS_STATUS_STATE,
  INITIAL_FEATURE_STORE_STATE,
} from './features';

const FEATURE_ID = 'feature-1';
const FEATURE_ATTRIBUTES = { status: 'Open' };
const FEATURE_PROPERTIES = {
  attributes: FEATURE_ATTRIBUTES,
  feature_geometry_webmercator: { coordinates: [[0, 0], [1, 1]], type: 'LineString' },
  id: FEATURE_ID,
  name: 'Water Point',
};

let featureHandler;
let featureRequests;

const server = setupServer(
  http.get(`${FEATURE_API_URL}:featureId/`, (info) => {
    featureRequests.push(new URL(info.request.url));

    return featureHandler(info);
  }),
  http.get(FEATURESET_API_URL, () => HttpResponse.json({
    features: [{ id: 'featureset-1', types: [{ id: 'type-1' }] }, { id: 'featureset-2', types: [] }],
  })),
);

const createFeatureResponse = (attributes) => HttpResponse.json({
  data: {
    features: [{ geometry: null, id: FEATURE_ID, properties: { ...FEATURE_PROPERTIES, attributes }, type: 'Feature' }],
    type: 'FeatureCollection',
  },
});

beforeAll(() => server.listen());

afterEach(() => server.resetHandlers());

afterAll(() => server.close());

describe('ducks - features', () => {
  let store;
  beforeEach(() => {
    featureHandler = () => createFeatureResponse(FEATURE_ATTRIBUTES);
    featureRequests = [];

    store = createStore(
      combineReducers({
        data: combineReducers({
          featureSets: featureSetsReducer,
          featureSetsStatus: featureSetsStatusReducer,
          featureStore: featureStoreReducer,
        }),
      }),
      applyMiddleware(thunk)
    );
  });

  describe('fetchFeature', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    test('asks for the feature without its geometry', async () => {
      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(featureRequests).toHaveLength(1);
      expect(featureRequests[0].pathname).toMatch(new RegExp(`feature/${FEATURE_ID}/$`));
      expect(featureRequests[0].searchParams.get('include_geometry')).toBe('false');
    });

    test('stores only the attributes of the feature by its id', async () => {
      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(store.getState().data.featureStore).toEqual({ [FEATURE_ID]: { attributes: FEATURE_ATTRIBUTES } });
    });

    test('requests a stored feature again to refresh its attributes', async () => {
      await store.dispatch(fetchFeature(FEATURE_ID));

      featureHandler = () => createFeatureResponse({ status: 'Closed' });
      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(featureRequests).toHaveLength(2);
      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual({ attributes: { status: 'Closed' } });
    });

    test('keeps the stored attributes while it refreshes them', async () => {
      await store.dispatch(fetchFeature(FEATURE_ID));

      const featureRequest = store.dispatch(fetchFeature(FEATURE_ID));

      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual(expect.objectContaining({
        attributes: FEATURE_ATTRIBUTES,
        isLoading: true,
      }));

      await featureRequest;
    });

    test('shares the request of a feature already on its way', async () => {
      await Promise.all([store.dispatch(fetchFeature(FEATURE_ID)), store.dispatch(fetchFeature(FEATURE_ID))]);

      expect(featureRequests).toHaveLength(1);
    });

    test('marks the feature as loading while its request is on its way', async () => {
      const featureRequest = store.dispatch(fetchFeature(FEATURE_ID));

      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual(expect.objectContaining({ isLoading: true }));

      await featureRequest;
    });

    test('requests a feature again after its request failed', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      featureHandler = () => new HttpResponse(null, { status: 500 });

      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual(expect.objectContaining({ hasError: true }));

      featureHandler = () => createFeatureResponse(FEATURE_ATTRIBUTES);

      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(featureRequests).toHaveLength(2);
      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual({ attributes: FEATURE_ATTRIBUTES });
    });

    test('keeps the stored attributes when a refresh fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      await store.dispatch(fetchFeature(FEATURE_ID));

      featureHandler = () => new HttpResponse(null, { status: 500 });
      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual({
        attributes: FEATURE_ATTRIBUTES,
        hasError: true,
      });
    });

    test('gives up on a request that does not answer in time, so a later one can retry', async () => {
      jest.useFakeTimers();
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      const axiosGetSpy = jest.spyOn(axios, 'get').mockImplementation((url, config) => new Promise((_, reject) => {
        if (config.timeout) {
          setTimeout(() => reject(new AxiosError('timeout exceeded', AxiosError.ECONNABORTED)), config.timeout);
        }
      }));

      const featureRequest = store.dispatch(fetchFeature(FEATURE_ID));
      await jest.advanceTimersByTimeAsync(FEATURE_REQUEST_TIMEOUT_MS);
      await featureRequest;

      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual(expect.objectContaining({ hasError: true }));

      axiosGetSpy.mockRestore();
      jest.useRealTimers();

      await store.dispatch(fetchFeature(FEATURE_ID));

      expect(store.getState().data.featureStore[FEATURE_ID]).toEqual({ attributes: FEATURE_ATTRIBUTES });
    });

    test.each([
      ['succeeds', () => createFeatureResponse(FEATURE_ATTRIBUTES)],
      ['fails', () => new HttpResponse(null, { status: 500 })],
    ])('ignores a request that %s after a sign-out', async (_, createResponse) => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      let respond;
      featureHandler = () => new Promise((resolve) => {
        respond = () => resolve(createResponse());
      });

      const featureRequest = store.dispatch(fetchFeature(FEATURE_ID));
      await waitFor(() => expect(respond).toBeDefined());

      store.dispatch(resetGlobalState());
      respond();
      await featureRequest;

      expect(store.getState().data.featureStore).toEqual(INITIAL_FEATURE_STORE_STATE);
    });
  });

  describe('fetchFeaturesets', () => {
    test('stores the featuresets that have feature types', async () => {
      await store.dispatch(fetchFeaturesets());

      expect(store.getState().data.featureSets).toEqual({ data: [{ id: 'featureset-1', types: [{ id: 'type-1' }] }] });
    });

    test('marks the featuresets loaded once they load', async () => {
      await store.dispatch(fetchFeaturesets());

      expect(store.getState().data.featureSetsStatus).toEqual({ error: null, isLoaded: true });
    });

    test('marks the featuresets loaded with the error when their request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(FEATURESET_API_URL, () => new HttpResponse(null, { status: 500 })));

      await store.dispatch(fetchFeaturesets());

      expect(store.getState().data.featureSetsStatus).toEqual({ error: expect.any(Error), isLoaded: true });
      expect(store.getState().data.featureSets).toEqual({ data: [] });
    });
  });

  describe('featureSetsStatusReducer', () => {
    test('starts out not loaded', () => {
      expect(store.getState().data.featureSetsStatus).toEqual(INITIAL_FEATURE_SETS_STATUS_STATE);
    });

    test('forgets the status on sign-out', async () => {
      await store.dispatch(fetchFeaturesets());

      store.dispatch(resetGlobalState());

      expect(store.getState().data.featureSetsStatus).toEqual(INITIAL_FEATURE_SETS_STATUS_STATE);
    });
  });

  describe('featureStoreReducer', () => {
    test('forgets every stored feature on sign-out', async () => {
      await store.dispatch(fetchFeature(FEATURE_ID));

      store.dispatch(resetGlobalState());

      expect(store.getState().data.featureStore).toEqual(INITIAL_FEATURE_STORE_STATE);
    });
  });
});
