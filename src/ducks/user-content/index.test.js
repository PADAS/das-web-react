import axios from 'axios';
import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import userContentReducer, {
  ABORT_CONTROLLERS,
  abortAllUploads,
  CLEAR,
  clearUserContent,
  COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL,
  COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL,
  COMMUNITY_UPLOAD_CHUNK_API_URL,
  COMPLETE_CHUNKED_UPLOAD_API_URL,
  INITIAL_STATE,
  INITIATE_CHUNKED_UPLOAD_API_URL,
  removeFile,
  REMOVE_UPLOAD,
  SET_CHUNKED_UPLOAD_STATUS,
  startChunkedUpload,
  SUGGESTED_CHUNK_SIZE,
  UPLOAD_CHUNK_API_URL,
  UPLOAD_FAILURE_REASONS,
  uploadFile,
} from './';

const MOCK_COMMUNITY_INPUT_VALUE = 'test-community-input';
const MOCK_UPLOAD_ID = 'test-upload-id';

jest.mock('uuid', () => ({ v4: () => MOCK_UPLOAD_ID }));

const server = setupServer(
  http.post(INITIATE_CHUNKED_UPLOAD_API_URL, () =>
    HttpResponse.json({ data: { chunk_size: SUGGESTED_CHUNK_SIZE, num_chunks: 1 } })
  ),
  http.put(UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 0), () => HttpResponse.json({})),
  http.post(COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_UPLOAD_ID), () => HttpResponse.json({})),
  http.post(COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE), () =>
    HttpResponse.json({ data: { chunk_size: SUGGESTED_CHUNK_SIZE, num_chunks: 1 } })
  ),
  http.put(
    COMMUNITY_UPLOAD_CHUNK_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID, 0),
    () => HttpResponse.json({})
  ),
  http.post(
    COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
    () => HttpResponse.json({})
  ),
);

describe('Ducks - User content', () => {
  beforeAll(() => server.listen());

  afterEach(() => {
    ABORT_CONTROLLERS.clear();
    server.resetHandlers();
    jest.restoreAllMocks();
  });

  afterAll(() => server.close());

  test('abortAllUploads aborts every upload in progress and clears the abort controllers map', () => {
    const controller1 = new AbortController();
    const controller2 = new AbortController();
    ABORT_CONTROLLERS.set('upload-1', controller1);
    ABORT_CONTROLLERS.set('upload-2', controller2);

    abortAllUploads()(jest.fn(), () => ({ data: { userContent: {} } }));

    expect(controller1.signal.aborted).toBe(true);
    expect(controller2.signal.aborted).toBe(true);
    expect(ABORT_CONTROLLERS.size).toBe(0);
  });

  test('abortAllUploads revokes the object URL of every upload, whatever its owner', () => {
    const revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL');
    const getState = () => ({
      data: {
        userContent: {
          'form-upload': { objectUrl: 'blob:http://localhost/form-url', ownerId: null, uploadId: 'form-upload' },
          'owned-upload': { objectUrl: 'blob:http://localhost/owned-url', ownerId: 'owner-1', uploadId: 'owned-upload' },
          'text-upload': { ownerId: 'owner-1', uploadId: 'text-upload' },
        },
      },
    });

    abortAllUploads()(jest.fn(), getState);

    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(2);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/form-url');
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/owned-url');
  });

  describe('clearUserContent', () => {
    const mockObjectUrl = 'blob:http://localhost/mock-url';

    let formController, ownedController, getState;
    beforeEach(() => {
      formController = new AbortController();
      ownedController = new AbortController();
      ABORT_CONTROLLERS.set('form-upload', formController);
      ABORT_CONTROLLERS.set('owned-upload', ownedController);

      getState = () => ({
        data: {
          userContent: {
            'form-upload': { objectUrl: mockObjectUrl, ownerId: null, uploadId: 'form-upload' },
            'owned-upload': { objectUrl: 'blob:http://localhost/owned-url', ownerId: 'owner-1', uploadId: 'owned-upload' },
          },
        },
      });
    });

    test('aborts the form uploads, revokes their object URLs and dispatches CLEAR when no owner is given', () => {
      const revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL');
      const dispatch = jest.fn();

      clearUserContent()(dispatch, getState);

      expect(formController.signal.aborted).toBe(true);
      expect(ABORT_CONTROLLERS.has('form-upload')).toBe(false);
      expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith(mockObjectUrl);
      expect(dispatch).toHaveBeenCalledWith({ payload: { ownerId: null }, type: CLEAR });
    });

    test('leaves the uploads of an owner running when no owner is given', () => {
      clearUserContent()(jest.fn(), getState);

      expect(ownedController.signal.aborted).toBe(false);
      expect(ABORT_CONTROLLERS.get('owned-upload')).toBe(ownedController);
    });

    test('aborts and revokes only the uploads of the owner it is given', () => {
      const revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL');
      const dispatch = jest.fn();

      clearUserContent('owner-1')(dispatch, getState);

      expect(ownedController.signal.aborted).toBe(true);
      expect(formController.signal.aborted).toBe(false);
      expect(ABORT_CONTROLLERS.has('owned-upload')).toBe(false);
      expect(ABORT_CONTROLLERS.get('form-upload')).toBe(formController);
      expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/owned-url');
      expect(dispatch).toHaveBeenCalledWith({ payload: { ownerId: 'owner-1' }, type: CLEAR });
    });
  });

  test('removeFile dispatches the REMOVE_UPLOAD action and aborts any in-progress upload', async () => {
    const abortController = new AbortController();
    const abortSpy = jest.spyOn(abortController, 'abort');
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    const dispatch = jest.fn();
    const getState = () => ({ data: { userContent: {} } });

    removeFile(MOCK_UPLOAD_ID)(dispatch, getState);

    expect(abortSpy).toHaveBeenCalledTimes(1);
    expect(ABORT_CONTROLLERS.has(MOCK_UPLOAD_ID)).toBe(false);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({
      payload: { uploadId: MOCK_UPLOAD_ID },
      type: REMOVE_UPLOAD,
    });
  });

  test('removeFile revokes the object URL when one exists in state', async () => {
    const mockObjectUrl = 'blob:http://localhost/mock-url';
    const revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL');

    const dispatch = jest.fn();
    const getState = () => ({
      data: { userContent: { [MOCK_UPLOAD_ID]: { objectUrl: mockObjectUrl } } },
    });

    removeFile(MOCK_UPLOAD_ID)(dispatch, getState);

    expect(revokeObjectURLSpy).toHaveBeenCalledWith(mockObjectUrl);
  });

  test('uploadFile dispatches the SET_CHUNKED_UPLOAD_STATUS action when the upload state is in progress', async () => {
    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });

    uploadFile(file)(dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: {
        filename: 'test.pdf',
        fileType: 'application/pdf',
        objectUrl: undefined,
        ownerId: null,
        progress: null,
        status: 'in_progress',
        uploadId: MOCK_UPLOAD_ID,
      },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile stores the owner it is given on the upload', async () => {
    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });

    uploadFile(file, null, 'owner-1')(dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: expect.objectContaining({ ownerId: 'owner-1', uploadId: MOCK_UPLOAD_ID }),
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile includes an object URL in the initial dispatch for image files', async () => {
    const mockObjectUrl = 'blob:http://localhost/mock-url';
    jest.spyOn(URL, 'createObjectURL').mockReturnValue(mockObjectUrl);

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.jpg', { type: 'image/jpeg' });

    uploadFile(file)(dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: {
        filename: 'test.jpg',
        fileType: 'image/jpeg',
        objectUrl: mockObjectUrl,
        ownerId: null,
        progress: null,
        status: 'in_progress',
        uploadId: MOCK_UPLOAD_ID,
      },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile dispatches the SET_CHUNKED_UPLOAD_STATUS action once the upload starts', async () => {
    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { progress: 0, status: 'in_progress', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile dispatches the SET_CHUNKED_UPLOAD_STATUS action when the upload state is complete', async () => {
    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile dispatches the SET_CHUNKED_UPLOAD_STATUS action for each uploaded chunk', async () => {
    server.use(
      http.post(INITIATE_CHUNKED_UPLOAD_API_URL, () =>
        HttpResponse.json({ data: { chunk_size: SUGGESTED_CHUNK_SIZE, num_chunks: 2 } })
      ),
      http.put(UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 1), () => HttpResponse.json({})),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { progress: 0.5, status: 'in_progress', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
    expect(dispatch).toHaveBeenCalledWith({
      payload: { progress: 1, status: 'in_progress', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile dispatches the SET_CHUNKED_UPLOAD_STATUS action when the upload state is failed', async () => {
    server.use(
      http.post(INITIATE_CHUNKED_UPLOAD_API_URL, () => HttpResponse.json({}, { status: 500 })),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { reason: UPLOAD_FAILURE_REASONS.UNKNOWN, status: 'failed', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile reports the failure reason of a rejection for a file that is too large', async () => {
    server.use(
      http.post(
        COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
        () => HttpResponse.json({}, { status: 413 })
      ),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, MOCK_COMMUNITY_INPUT_VALUE);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { reason: UPLOAD_FAILURE_REASONS.TOO_LARGE, status: 'failed', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile reports the failure reason of a rejection for a file of a disallowed type', async () => {
    server.use(
      http.post(
        COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
        () => HttpResponse.json({}, { status: 415 })
      ),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, MOCK_COMMUNITY_INPUT_VALUE);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { reason: UPLOAD_FAILURE_REASONS.UNSUPPORTED_TYPE, status: 'failed', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile reports the failure reason of a rejection for exceeding the upload rate limit', async () => {
    server.use(
      http.post(
        COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
        () => HttpResponse.json({}, { status: 429 })
      ),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, MOCK_COMMUNITY_INPUT_VALUE);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { reason: UPLOAD_FAILURE_REASONS.TOO_MANY_REQUESTS, status: 'failed', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile classifies a rejection by the status code in the response body rather than the HTTP status', async () => {
    server.use(
      http.post(
        COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
        () => HttpResponse.json({ status: { code: 413, detail: 'Request body too large' } }, { status: 400 })
      ),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, MOCK_COMMUNITY_INPUT_VALUE);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { reason: UPLOAD_FAILURE_REASONS.TOO_LARGE, status: 'failed', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile requests the authenticated endpoints without skipping auth when there is no community input value', async () => {
    const postSpy = jest.spyOn(axios, 'post');
    const putSpy = jest.spyOn(axios, 'put');

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(postSpy).toHaveBeenCalledWith(
      INITIATE_CHUNKED_UPLOAD_API_URL,
      { chunk_size: SUGGESTED_CHUNK_SIZE, filename: 'test.pdf', id: MOCK_UPLOAD_ID, size: file.size },
      { signal: abortController.signal }
    );
    expect(putSpy).toHaveBeenCalledWith(
      UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 0),
      expect.anything(),
      { headers: { 'Content-Type': 'application/octet-stream' }, signal: abortController.signal }
    );
    expect(postSpy).toHaveBeenCalledWith(
      COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_UPLOAD_ID),
      {},
      { signal: abortController.signal }
    );
    expect(dispatch).toHaveBeenCalledWith({
      payload: { progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile requests the community endpoints skipping auth when there is a community input value', async () => {
    const postSpy = jest.spyOn(axios, 'post');
    const putSpy = jest.spyOn(axios, 'put');

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, MOCK_COMMUNITY_INPUT_VALUE);

    expect(postSpy).toHaveBeenCalledWith(
      COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
      { chunk_size: SUGGESTED_CHUNK_SIZE, filename: 'test.pdf', id: MOCK_UPLOAD_ID, size: file.size },
      { signal: abortController.signal, skipAuth: true }
    );
    expect(putSpy).toHaveBeenCalledWith(
      COMMUNITY_UPLOAD_CHUNK_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID, 0),
      expect.anything(),
      {
        headers: { 'Content-Type': 'application/octet-stream' },
        signal: abortController.signal,
        skipAuth: true,
      }
    );
    expect(postSpy).toHaveBeenCalledWith(
      COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
      {},
      { signal: abortController.signal, skipAuth: true }
    );
    expect(dispatch).toHaveBeenCalledWith({
      payload: { progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID },
      type: SET_CHUNKED_UPLOAD_STATUS,
    });
  });

  test('uploadFile forwards its community input value so the upload it starts requests the community endpoints', async () => {
    const postSpy = jest.spyOn(axios, 'post');
    const putSpy = jest.spyOn(axios, 'put');

    let onUploadCompleted;
    const uploadCompleted = new Promise((resolve) => {
      onUploadCompleted = resolve;
    });
    server.use(
      http.post(COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_UPLOAD_ID), () => {
        onUploadCompleted();

        return HttpResponse.json({});
      }),
      http.post(COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID), () => {
        onUploadCompleted();

        return HttpResponse.json({});
      }),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });

    uploadFile(file, MOCK_COMMUNITY_INPUT_VALUE)(dispatch);
    await uploadCompleted;

    expect(postSpy).toHaveBeenCalledWith(
      COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
      { chunk_size: SUGGESTED_CHUNK_SIZE, filename: 'test.pdf', id: MOCK_UPLOAD_ID, size: file.size },
      expect.objectContaining({ skipAuth: true })
    );
    expect(putSpy).toHaveBeenCalledWith(
      COMMUNITY_UPLOAD_CHUNK_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID, 0),
      expect.anything(),
      expect.objectContaining({ skipAuth: true })
    );
    expect(postSpy).toHaveBeenCalledWith(
      COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
      {},
      expect.objectContaining({ skipAuth: true })
    );
  });

  test('uploadFile does not dispatch the SET_CHUNKED_UPLOAD_STATUS action when the upload is aborted', async () => {
    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    abortController.abort();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(dispatch).not.toHaveBeenCalled();
  });

  describe('userContentReducer', () => {
    test('returns the initial state', async () => {
      expect(userContentReducer(undefined, {})).toEqual(INITIAL_STATE);
    });

    test('handles a CLEAR action by removing only the uploads of the owner it carries', () => {
      const state = {
        'form-upload': { ownerId: null, status: 'in_progress', uploadId: 'form-upload' },
        'owned-upload': { ownerId: 'owner-1', status: 'in_progress', uploadId: 'owned-upload' },
      };

      expect(userContentReducer(state, { payload: { ownerId: null }, type: CLEAR })).toEqual({
        'owned-upload': state['owned-upload'],
      });
      expect(userContentReducer(state, { payload: { ownerId: 'owner-1' }, type: CLEAR })).toEqual({
        'form-upload': state['form-upload'],
      });
    });

    test('handles a REMOVE_UPLOAD action', async () => {
      const state = {
        [MOCK_UPLOAD_ID]: {
          filename: 'test.pdf',
          fileType: 'application/pdf',
          progress: 1,
          status: 'complete',
          uploadId: MOCK_UPLOAD_ID,
        },
      };
      const action = { payload: { uploadId: MOCK_UPLOAD_ID }, type: REMOVE_UPLOAD };

      expect(userContentReducer(state, action)).toEqual({});
    });

    test('handles a SET_CHUNKED_UPLOAD_STATUS action', async () => {
      const payload = {
        filename: 'test.pdf',
        fileType: 'application/pdf',
        progress: null,
        status: 'in_progress',
        uploadId: MOCK_UPLOAD_ID,
      };
      const action = { payload, type: SET_CHUNKED_UPLOAD_STATUS };
      const expectedState = {
        [MOCK_UPLOAD_ID]: {
          filename: 'test.pdf',
          fileType: 'application/pdf',
          progress: null,
          status: 'in_progress',
          uploadId: MOCK_UPLOAD_ID,
        },
      };

      expect(userContentReducer(INITIAL_STATE, action)).toEqual(expectedState);
    });

    test('handles a SET_CHUNKED_UPLOAD_STATUS action by merging into an existing entry', async () => {
      const state = {
        [MOCK_UPLOAD_ID]: {
          filename: 'test.pdf',
          fileType: 'application/pdf',
          progress: 0,
          status: 'in_progress',
          uploadId: MOCK_UPLOAD_ID,
        },
      };
      const payload = { progress: 0.5, status: 'in_progress', uploadId: MOCK_UPLOAD_ID };
      const action = { payload, type: SET_CHUNKED_UPLOAD_STATUS };
      const expectedState = {
        [MOCK_UPLOAD_ID]: {
          filename: 'test.pdf',
          fileType: 'application/pdf',
          progress: 0.5,
          status: 'in_progress',
          uploadId: MOCK_UPLOAD_ID,
        },
      };

      expect(userContentReducer(state, action)).toEqual(expectedState);
    });
  });
});
