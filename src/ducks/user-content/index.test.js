import axios from 'axios';
import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import userContentReducer, {
  ABORT_CONTROLLERS,
  abortAllUploads,
  CHUNKED_UPLOAD_STATUS_API_URL,
  CLEAR,
  clearUserContent,
  COMMUNITY_CHUNKED_UPLOAD_STATUS_API_URL,
  COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL,
  COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL,
  COMMUNITY_UPLOAD_CHUNK_API_URL,
  COMPLETE_CHUNKED_UPLOAD_API_URL,
  INACTIVITY_TIMEOUT_MS,
  INITIAL_STATE,
  INITIATE_CHUNKED_UPLOAD_API_URL,
  removeFile,
  REMOVE_UPLOAD,
  RETRY_DELAYS_MS,
  SET_CHUNKED_UPLOAD_STATUS,
  startChunkedUpload,
  SUGGESTED_CHUNK_SIZE,
  UPLOAD_CHUNK_API_URL,
  UPLOAD_FAILURE_REASONS,
  uploadFile,
  USERCONTENT_API_URL,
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
      http.post(INITIATE_CHUNKED_UPLOAD_API_URL, () => HttpResponse.json({}, { status: 400 })),
    );

    const dispatch = jest.fn();
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const abortController = new AbortController();
    ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);

    await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      payload: { reason: UPLOAD_FAILURE_REASONS.UNKNOWN, status: 'failed', tries: 1, uploadId: MOCK_UPLOAD_ID },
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
      payload: { reason: UPLOAD_FAILURE_REASONS.TOO_LARGE, status: 'failed', tries: 1, uploadId: MOCK_UPLOAD_ID },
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
      payload: {
        reason: UPLOAD_FAILURE_REASONS.UNSUPPORTED_TYPE,
        status: 'failed',
        tries: 1,
        uploadId: MOCK_UPLOAD_ID,
      },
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
      payload: {
        reason: UPLOAD_FAILURE_REASONS.TOO_MANY_REQUESTS,
        status: 'failed',
        tries: 1,
        uploadId: MOCK_UPLOAD_ID,
      },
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
      payload: { reason: UPLOAD_FAILURE_REASONS.TOO_LARGE, status: 'failed', tries: 1, uploadId: MOCK_UPLOAD_ID },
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
      { onUploadProgress: expect.any(Function), signal: expect.any(AbortSignal) }
    );
    expect(putSpy).toHaveBeenCalledWith(
      UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 0),
      expect.anything(),
      {
        headers: { 'Content-Type': 'application/octet-stream' },
        onUploadProgress: expect.any(Function),
        signal: expect.any(AbortSignal),
      }
    );
    expect(postSpy).toHaveBeenCalledWith(
      COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_UPLOAD_ID),
      {},
      { onUploadProgress: expect.any(Function), signal: expect.any(AbortSignal) }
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
      { onUploadProgress: expect.any(Function), signal: expect.any(AbortSignal), skipAuth: true }
    );
    expect(putSpy).toHaveBeenCalledWith(
      COMMUNITY_UPLOAD_CHUNK_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID, 0),
      expect.anything(),
      {
        headers: { 'Content-Type': 'application/octet-stream' },
        onUploadProgress: expect.any(Function),
        signal: expect.any(AbortSignal),
        skipAuth: true,
      }
    );
    expect(postSpy).toHaveBeenCalledWith(
      COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
      {},
      { onUploadProgress: expect.any(Function), signal: expect.any(AbortSignal), skipAuth: true }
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

  describe('startChunkedUpload', () => {
    const CHUNK_SIZE = 4;
    const NUM_CHUNKS = 3;
    const TOTAL_RETRY_WAIT_MS = RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0);

    const respond = (data = {}) => HttpResponse.json({ data });
    const respondWithStatus = (status, body = {}) => HttpResponse.json(body, { status });
    const dropConnection = () => HttpResponse.error();

    let abortController;
    let complete;
    let dispatch;
    let file;
    let getStatus;
    let getStoredFile;
    let initiate;
    let putChunk;

    const lastStatus = () => dispatch.mock.calls.at(-1)[0].payload;
    const putChunkIndexes = () => putChunk.mock.calls.map((call) => call[0]);
    const putChunkContents = () => putChunk.mock.calls.map((call) => call[1]);

    // MSW answers on real ticks, so let them run before and after moving the fake clock.
    const flushRequests = async () => {
      for (let tick = 0; tick < 20; tick++) {
        await new Promise((resolve) => setImmediate(resolve));
      }
    };
    const advanceTime = async (milliseconds) => {
      await flushRequests();
      await jest.advanceTimersByTimeAsync(milliseconds);
      await flushRequests();
    };
    const runUpload = async (communityInputValue = null) => {
      let isSettled = false;
      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, communityInputValue)
        .finally(() => { isSettled = true; });
      for (let elapsed = 0; !isSettled && elapsed <= TOTAL_RETRY_WAIT_MS * 2; elapsed += 500) {
        await advanceTime(500);
      }
      await upload;
    };

    const useHandlers = ({ chunkUrl, completeUrl, initiateUrl, statusUrl }) => server.use(
      http.post(initiateUrl, () => initiate()),
      http.put(chunkUrl, async ({ params, request }) => putChunk(Number(params.chunkIndex), await request.text())),
      http.get(statusUrl, () => getStatus()),
      http.post(completeUrl, () => complete()),
      http.get(USERCONTENT_API_URL(MOCK_UPLOAD_ID), ({ request }) => getStoredFile(request.headers.get('Range')))
    );

    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });

      file = new File(['abcdefghij'], 'test.pdf', { type: 'application/pdf' });
      abortController = new AbortController();
      ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);
      dispatch = jest.fn();

      initiate = jest.fn(() => respond({ chunk_size: CHUNK_SIZE, num_chunks: NUM_CHUNKS }));
      putChunk = jest.fn(() => respond());
      getStatus = jest.fn(() => respond({ chunk_size: CHUNK_SIZE, next_chunk_index: 0, num_chunks: NUM_CHUNKS }));
      complete = jest.fn(() => respond());
      getStoredFile = jest.fn(() => new HttpResponse('a', { status: 206 }));

      useHandlers({
        chunkUrl: UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, ':chunkIndex'),
        completeUrl: COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_UPLOAD_ID),
        initiateUrl: INITIATE_CHUNKED_UPLOAD_API_URL,
        statusUrl: CHUNKED_UPLOAD_STATUS_API_URL(MOCK_UPLOAD_ID),
      });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('uploads a file of many chunks in order and completes', async () => {
      await runUpload();

      expect(putChunkIndexes()).toEqual([0, 1, 2]);
      expect(putChunkContents()).toEqual(['abcd', 'efgh', 'ij']);
      expect(getStatus).not.toHaveBeenCalled();
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('sends a chunk again after two 503 responses and completes with 3 sends of that chunk', async () => {
      putChunk
        .mockImplementationOnce(() => respondWithStatus(503))
        .mockImplementationOnce(() => respondWithStatus(503));

      await runUpload();

      expect(putChunkIndexes().filter((index) => index === 0)).toHaveLength(3);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails after 6 sends, waiting 1, 2, 4, 8 and 16 seconds between them', async () => {
      initiate.mockImplementation(dropConnection);

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await advanceTime(0);
      expect(initiate).toHaveBeenCalledTimes(1);

      for (const [index, delay] of RETRY_DELAYS_MS.entries()) {
        await advanceTime(delay - 1);
        expect(initiate).toHaveBeenCalledTimes(index + 1);
        await advanceTime(1);
        expect(initiate).toHaveBeenCalledTimes(index + 2);
      }
      await upload;

      expect(initiate).toHaveBeenCalledTimes(6);
      expect(lastStatus()).toEqual({
        reason: UPLOAD_FAILURE_REASONS.UNKNOWN,
        status: 'failed',
        tries: 6,
        uploadId: MOCK_UPLOAD_ID,
      });
    });

    test.each([408, 500, 502, 504])('sends a request again after a %s response', async (status) => {
      complete.mockImplementationOnce(() => respondWithStatus(status));

      await runUpload();

      expect(complete).toHaveBeenCalledTimes(2);
      expect(lastStatus().status).toBe('complete');
    });

    test.each([
      [400, UPLOAD_FAILURE_REASONS.UNKNOWN],
      [401, UPLOAD_FAILURE_REASONS.UNKNOWN],
      [403, UPLOAD_FAILURE_REASONS.UNKNOWN],
      [404, UPLOAD_FAILURE_REASONS.UNKNOWN],
      [413, UPLOAD_FAILURE_REASONS.TOO_LARGE],
      [415, UPLOAD_FAILURE_REASONS.UNSUPPORTED_TYPE],
      [429, UPLOAD_FAILURE_REASONS.TOO_MANY_REQUESTS],
    ])('fails at once after 1 send on a %s response', async (status, reason) => {
      putChunk.mockImplementationOnce(() => respondWithStatus(status));

      await runUpload();

      expect(putChunk).toHaveBeenCalledTimes(1);
      expect(getStatus).not.toHaveBeenCalled();
      expect(lastStatus()).toEqual({ reason, status: 'failed', tries: 1, uploadId: MOCK_UPLOAD_ID });
    });

    test('sends a request again when its DAS envelope code is 503 under an HTTP 400', async () => {
      complete.mockImplementationOnce(() => respondWithStatus(400, { status: { code: 503 } }));

      await runUpload();

      expect(complete).toHaveBeenCalledTimes(2);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails at once when its DAS envelope code is 413 under an HTTP 500', async () => {
      putChunk.mockImplementationOnce(() => respondWithStatus(500, { status: { code: 413 } }));

      await runUpload();

      expect(putChunk).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({
        reason: UPLOAD_FAILURE_REASONS.TOO_LARGE,
        status: 'failed',
        tries: 1,
        uploadId: MOCK_UPLOAD_ID,
      });
    });

    test('stops without a failure when the upload is aborted during a wait', async () => {
      initiate.mockImplementation(dropConnection);

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await advanceTime(RETRY_DELAYS_MS[0] / 2);
      removeFile(MOCK_UPLOAD_ID)(jest.fn(), () => ({ data: { userContent: {} } }));
      await upload;
      await advanceTime(60 * 1000);

      expect(initiate).toHaveBeenCalledTimes(1);
      expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({
        payload: expect.objectContaining({ status: 'failed' }),
      }));
    });

    test('continues from the first chunk DAS has not received after a dropped connection', async () => {
      putChunk.mockImplementation((chunkIndex) => (chunkIndex === 1 && putChunk.mock.calls.length === 2
        ? dropConnection()
        : respond()));
      getStatus.mockImplementation(() => respond({ next_chunk_index: 2 }));

      await runUpload();

      expect(getStatus).toHaveBeenCalledTimes(1);
      expect(putChunkIndexes()).toEqual([0, 1, 2]);
      expect(putChunkContents()).toEqual(['abcd', 'efgh', 'ij']);
      expect(lastStatus().status).toBe('complete');
    });

    test('gives the next chunk its own 5 retries after DAS reports it stored the chunk that failed', async () => {
      let chunkTwoSends = 0;
      putChunk.mockImplementation((chunkIndex) => {
        if (chunkIndex === 1) {
          return dropConnection();
        }
        if (chunkIndex === 2) {
          chunkTwoSends++;

          return chunkTwoSends <= 5 ? respondWithStatus(503) : respond();
        }

        return respond();
      });
      getStatus.mockImplementation(() => respond({ next_chunk_index: 2 }));

      await runUpload();

      expect(chunkTwoSends).toBe(6);
      expect(lastStatus().status).toBe('complete');
    });

    test('resumes a one-chunk upload whose chunk reached DAS before the connection dropped', async () => {
      initiate.mockImplementation(() => respond({ chunk_size: SUGGESTED_CHUNK_SIZE, num_chunks: 1 }));
      putChunk.mockImplementationOnce(dropConnection);
      getStatus.mockImplementation(() => respond({ next_chunk_index: 1 }));

      await runUpload();

      expect(putChunk).toHaveBeenCalledTimes(1);
      expect(complete).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('resumes from the status read after it recovers from a 503', async () => {
      putChunk.mockImplementationOnce(dropConnection);
      getStatus
        .mockImplementationOnce(() => respondWithStatus(503))
        .mockImplementation(() => respond({ next_chunk_index: 1 }));

      await runUpload();

      expect(getStatus).toHaveBeenCalledTimes(2);
      expect(putChunkIndexes()).toEqual([0, 1, 2]);
      expect(putChunkContents()).toEqual(['abcd', 'efgh', 'ij']);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails once without completing when every status read fails', async () => {
      putChunk.mockImplementationOnce(dropConnection);
      getStatus.mockImplementation(() => respondWithStatus(503));

      await runUpload();

      expect(putChunk).toHaveBeenCalledTimes(1);
      expect(getStatus).toHaveBeenCalledTimes(5);
      expect(complete).not.toHaveBeenCalled();
      expect(dispatch.mock.calls.filter((call) => call[0].payload.status === 'failed')).toHaveLength(1);
      expect(lastStatus()).toEqual({
        reason: UPLOAD_FAILURE_REASONS.UNKNOWN,
        status: 'failed',
        tries: 6,
        uploadId: MOCK_UPLOAD_ID,
      });
    });

    test('reads the community status route for a community upload', async () => {
      useHandlers({
        chunkUrl: COMMUNITY_UPLOAD_CHUNK_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID, ':chunkIndex'),
        completeUrl: COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
        initiateUrl: COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
        statusUrl: COMMUNITY_CHUNKED_UPLOAD_STATUS_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
      });
      putChunk.mockImplementationOnce(dropConnection);

      await runUpload(MOCK_COMMUNITY_INPUT_VALUE);

      expect(getStatus).toHaveBeenCalledTimes(1);
      expect(lastStatus().status).toBe('complete');
    });

    test.each([403, 404])('fails at once when the status read before a new send gets %s', async (status) => {
      putChunk.mockImplementationOnce(dropConnection);
      getStatus.mockImplementation(() => respondWithStatus(status));

      await runUpload();

      expect(getStatus).toHaveBeenCalledTimes(1);
      expect(putChunk).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({
        reason: UPLOAD_FAILURE_REASONS.UNKNOWN,
        status: 'failed',
        tries: 2,
        uploadId: MOCK_UPLOAD_ID,
      });
    });

    test('continues the session from the status read when a re-sent initiate gets 409', async () => {
      initiate
        .mockImplementationOnce(dropConnection)
        .mockImplementationOnce(() => respondWithStatus(409));
      getStatus.mockImplementation(() => respond({
        chunk_size: CHUNK_SIZE,
        next_chunk_index: 1,
        num_chunks: NUM_CHUNKS,
      }));

      await runUpload();

      expect(putChunkIndexes()).toEqual([1, 2]);
      expect(putChunkContents()).toEqual(['efgh', 'ij']);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails on a 409 to the first initiate', async () => {
      initiate.mockImplementationOnce(() => respondWithStatus(409));

      await runUpload();

      expect(getStatus).not.toHaveBeenCalled();
      expect(lastStatus().status).toBe('failed');
    });

    test('completes when a re-sent complete gets 409', async () => {
      complete
        .mockImplementationOnce(dropConnection)
        .mockImplementationOnce(() => respondWithStatus(409));

      await runUpload();

      expect(complete).toHaveBeenCalledTimes(2);
      expect(getStoredFile).not.toHaveBeenCalled();
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('completes when a re-sent complete gets 404 and DAS has the file', async () => {
      complete
        .mockImplementationOnce(dropConnection)
        .mockImplementationOnce(() => respondWithStatus(404));

      await runUpload();

      expect(complete).toHaveBeenCalledTimes(2);
      expect(getStoredFile).toHaveBeenCalledWith('bytes=0-0');
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('fails when a re-sent complete gets 404 and DAS does not have the file', async () => {
      complete
        .mockImplementationOnce(dropConnection)
        .mockImplementationOnce(() => respondWithStatus(404));
      getStoredFile.mockImplementation(() => respondWithStatus(404));

      await runUpload();

      expect(complete).toHaveBeenCalledTimes(2);
      expect(getStoredFile).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({
        reason: UPLOAD_FAILURE_REASONS.UNKNOWN,
        status: 'failed',
        tries: 2,
        uploadId: MOCK_UPLOAD_ID,
      });
    });

    test('fails without reading the file when a re-sent community complete gets 404', async () => {
      useHandlers({
        chunkUrl: COMMUNITY_UPLOAD_CHUNK_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID, ':chunkIndex'),
        completeUrl: COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
        initiateUrl: COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(MOCK_COMMUNITY_INPUT_VALUE),
        statusUrl: COMMUNITY_CHUNKED_UPLOAD_STATUS_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
      });
      complete
        .mockImplementationOnce(dropConnection)
        .mockImplementationOnce(() => respondWithStatus(404));

      await runUpload(MOCK_COMMUNITY_INPUT_VALUE);

      expect(getStoredFile).not.toHaveBeenCalled();
      expect(lastStatus().status).toBe('failed');
    });

    // MSW cannot hold a request open or report upload progress, so these drive axios directly.
    describe('inactivity timeout', () => {
      let getSpy;
      let putSpy;

      const hangUntilAborted = (config) => new Promise((_, reject) => {
        config.signal.addEventListener('abort', () => reject(new axios.CanceledError()), { once: true });
      });

      beforeEach(() => {
        jest.useFakeTimers();

        jest.spyOn(axios, 'post').mockResolvedValue({
          data: { data: { chunk_size: CHUNK_SIZE, num_chunks: NUM_CHUNKS } },
        });
        putSpy = jest.spyOn(axios, 'put').mockResolvedValue({ data: { data: {} } });
        getSpy = jest.spyOn(axios, 'get').mockResolvedValue({ data: { data: { next_chunk_index: 0 } } });
      });

      test('cancels and sends again a request with no upload progress for 120 seconds', async () => {
        putSpy.mockImplementationOnce((url, body, config) => hangUntilAborted(config));

        const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
        await jest.advanceTimersByTimeAsync(INACTIVITY_TIMEOUT_MS - 1);
        expect(putSpy).toHaveBeenCalledTimes(1);
        expect(putSpy.mock.calls[0][2].signal.aborted).toBe(false);

        await jest.advanceTimersByTimeAsync(1);
        expect(putSpy.mock.calls[0][2].signal.aborted).toBe(true);
        expect(abortController.signal.aborted).toBe(false);

        await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
        await upload;

        expect(getSpy).toHaveBeenCalledTimes(1);
        expect(putSpy.mock.calls[1][0]).toBe(UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 0));
        expect(lastStatus().status).toBe('complete');
      });

      test('does not cancel a chunk that sends steadily for 150 seconds', async () => {
        putSpy.mockImplementationOnce((url, body, config) => new Promise((resolve, reject) => {
          config.signal.addEventListener('abort', () => reject(new axios.CanceledError()), { once: true });
          let seconds = 0;
          const interval = setInterval(() => {
            seconds += 30;
            config.onUploadProgress({ loaded: seconds, total: 150 });
            if (seconds === 150) {
              clearInterval(interval);
              resolve({ data: { data: {} } });
            }
          }, 30 * 1000);
        }));

        const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
        await jest.advanceTimersByTimeAsync(150 * 1000);
        await upload;

        expect(putSpy).toHaveBeenCalledTimes(NUM_CHUNKS);
        expect(getSpy).not.toHaveBeenCalled();
        expect(lastStatus().status).toBe('complete');
      });

      test('does not send again a request cancelled by removing the file', async () => {
        putSpy.mockImplementationOnce((url, body, config) => hangUntilAborted(config));

        const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
        await jest.advanceTimersByTimeAsync(1000);
        removeFile(MOCK_UPLOAD_ID)(jest.fn(), () => ({ data: { userContent: {} } }));
        await upload;
        await jest.advanceTimersByTimeAsync(INACTIVITY_TIMEOUT_MS + 60 * 1000);

        expect(putSpy).toHaveBeenCalledTimes(1);
        expect(getSpy).not.toHaveBeenCalled();
        expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({
          payload: expect.objectContaining({ status: 'failed' }),
        }));
      });
    });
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
