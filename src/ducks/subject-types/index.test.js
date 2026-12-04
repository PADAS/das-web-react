import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import subjectTypesReducer, {
  FETCH_SUBJECT_TYPES_FAILURE,
  FETCH_SUBJECT_TYPES_SUCCESS,
  fetchSubjectTypes,
  INITIAL_STATE,
  SUBJECT_TYPES_API_URL,
} from './';

const SUBJECT_TYPES = [
  { display: 'Person', subtypes: [{ display: 'Ranger', value: 'ranger' }], value: 'person' },
  { display: 'Wildlife', subtypes: [{ display: 'Elephant', value: 'elephant' }], value: 'wildlife' },
];

const server = setupServer();

describe('ducks - subject-types', () => {
  let requestUrl;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

  beforeEach(() => {
    requestUrl = null;

    server.use(http.get(SUBJECT_TYPES_API_URL, ({ request }) => {
      requestUrl = new URL(request.url);

      return HttpResponse.json({ data: SUBJECT_TYPES });
    }));
  });

  afterEach(() => server.resetHandlers());

  afterAll(() => server.close());

  describe('fetchSubjectTypes', () => {
    test('asks for the enabled subject types only, with their subtypes', async () => {
      await fetchSubjectTypes()(jest.fn());

      expect(requestUrl.searchParams.has('include_inactive')).toBe(false);
      expect(requestUrl.searchParams.get('include_subtypes')).toBe('true');
    });

    test('dispatches the fetched subject types', async () => {
      const dispatch = jest.fn();

      await fetchSubjectTypes()(dispatch);

      expect(dispatch).toHaveBeenCalledWith({ payload: SUBJECT_TYPES, type: FETCH_SUBJECT_TYPES_SUCCESS });
    });

    test('dispatches the failure when the request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(SUBJECT_TYPES_API_URL, () => new HttpResponse(null, { status: 500 })));
      const dispatch = jest.fn();

      await fetchSubjectTypes()(dispatch);

      expect(dispatch).toHaveBeenCalledWith({ payload: expect.any(Error), type: FETCH_SUBJECT_TYPES_FAILURE });
      expect(console.warn).toHaveBeenCalledWith('error fetching the subject types', expect.any(Error));
    });
  });

  describe('subjectTypesReducer', () => {
    test('starts unloaded and empty', () => {
      expect(subjectTypesReducer(undefined, {})).toEqual(INITIAL_STATE);
    });

    test('stores the subject types when they are fetched', () => {
      const state = subjectTypesReducer(
        { error: new Error('Network error'), isLoaded: true, types: [] },
        { payload: SUBJECT_TYPES, type: FETCH_SUBJECT_TYPES_SUCCESS }
      );

      expect(state).toEqual({ error: null, isLoaded: true, types: SUBJECT_TYPES });
    });

    test('keeps the error and the types it had when the subject types fail to load', () => {
      const error = new Error('Network error');

      const state = subjectTypesReducer(
        { error: null, isLoaded: true, types: SUBJECT_TYPES },
        { payload: error, type: FETCH_SUBJECT_TYPES_FAILURE }
      );

      expect(state).toEqual({ error, isLoaded: true, types: SUBJECT_TYPES });
    });
  });
});
