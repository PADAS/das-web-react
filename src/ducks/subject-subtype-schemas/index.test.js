import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import subjectSubtypeSchemasReducer, {
  FETCH_SUBJECT_SUBTYPE_SCHEMA,
  FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE,
  FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS,
  fetchSubjectSubtypeSchema,
  INITIAL_STATE,
  SUBJECT_SUBTYPE_SCHEMA_API_URL,
} from './';

const SCHEMA = { json: { properties: {} }, ui: { fields: {}, order: [], sections: {} } };

const server = setupServer();

describe('ducks - subject-subtype-schemas', () => {
  let requestUrl;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

  beforeEach(() => {
    requestUrl = null;

    server.use(http.get(SUBJECT_SUBTYPE_SCHEMA_API_URL('ranger'), ({ request }) => {
      requestUrl = new URL(request.url);

      return HttpResponse.json(SCHEMA);
    }));
  });

  afterEach(() => server.resetHandlers());

  afterAll(() => server.close());

  describe('SUBJECT_SUBTYPE_SCHEMA_API_URL', () => {
    test('encodes the subtype value', () => {
      expect(SUBJECT_SUBTYPE_SCHEMA_API_URL('red/fox')).toMatch(/subjectsubtypes\/red%2Ffox\/schema\/$/);
    });
  });

  describe('fetchSubjectSubtypeSchema', () => {
    test('asks for the rendered schema with enum choices', async () => {
      await fetchSubjectSubtypeSchema('ranger')(jest.fn());

      expect(requestUrl.searchParams.get('pre_render')).toBe('true');
      expect(requestUrl.searchParams.get('s_format')).toBe('enum');
    });

    test('dispatches the start of the request, then the fetched schema', async () => {
      const dispatch = jest.fn();

      await fetchSubjectSubtypeSchema('ranger')(dispatch);

      expect(dispatch.mock.calls).toEqual([
        [{ payload: { subjectSubtypeValue: 'ranger' }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA }],
        [{ payload: { schema: SCHEMA, subjectSubtypeValue: 'ranger' }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS }],
      ]);
    });

    test('dispatches the failure when the request fails', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      server.use(http.get(SUBJECT_SUBTYPE_SCHEMA_API_URL('ranger'), () => new HttpResponse(null, { status: 404 })));
      const dispatch = jest.fn();

      await fetchSubjectSubtypeSchema('ranger')(dispatch);

      expect(dispatch).toHaveBeenLastCalledWith({
        payload: { error: expect.any(Error), subjectSubtypeValue: 'ranger' },
        type: FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE,
      });
      expect(console.warn).toHaveBeenCalledWith('error fetching the subject subtype schema', expect.any(Error));
    });
  });

  describe('subjectSubtypeSchemasReducer', () => {
    test('starts empty', () => {
      expect(subjectSubtypeSchemasReducer(undefined, {})).toEqual(INITIAL_STATE);
    });

    test('keeps the schema it had while the subtype loads again', () => {
      const state = subjectSubtypeSchemasReducer(
        { ranger: { isLoading: false, schema: SCHEMA } },
        { payload: { subjectSubtypeValue: 'ranger' }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA }
      );

      expect(state).toEqual({ ranger: { isLoading: true, schema: SCHEMA } });
    });

    test('stores the schema of the subtype it was fetched for', () => {
      const state = subjectSubtypeSchemasReducer(
        { elephant: { isLoading: false, schema: SCHEMA }, ranger: { isLoading: true } },
        { payload: { schema: SCHEMA, subjectSubtypeValue: 'ranger' }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA_SUCCESS }
      );

      expect(state).toEqual({
        elephant: { isLoading: false, schema: SCHEMA },
        ranger: { isLoading: false, schema: SCHEMA },
      });
    });

    test('stores the error of the subtype that failed to load', () => {
      const error = new Error('Not found');

      const state = subjectSubtypeSchemasReducer(
        { ranger: { isLoading: true } },
        { payload: { error, subjectSubtypeValue: 'ranger' }, type: FETCH_SUBJECT_SUBTYPE_SCHEMA_FAILURE }
      );

      expect(state).toEqual({ ranger: { error, isLoading: false } });
    });
  });
});
