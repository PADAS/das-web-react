import axios from 'axios';
import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import { trackEventFactory } from '../../utils/analytics';
import userContentReducer, {
  ABORT_CONTROLLERS,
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
} from './';

const MOCK_COMMUNITY_INPUT_VALUE = 'test-community-input';
const MOCK_UPLOAD_ID = 'test-upload-id';

jest.mock('uuid', () => ({ v4: () => MOCK_UPLOAD_ID }));
jest.mock('../../utils/analytics', () => {
  const track = jest.fn();

  return { ...jest.requireActual('../../utils/analytics'), trackEventFactory: () => ({ track }) };
});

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

  test('clearUserContent aborts all in-progress uploads, clears the abort controllers map, revokes all the object URLs from the uploads that have one, and dispatches CLEAR_USER_CONTENT', () => {
    const controller1 = new AbortController();
    const controller2 = new AbortController();
    const abort1 = jest.spyOn(controller1, 'abort');
    const abort2 = jest.spyOn(controller2, 'abort');
    ABORT_CONTROLLERS.set('upload-1', controller1);
    ABORT_CONTROLLERS.set('upload-2', controller2);

    const mockObjectUrl = 'blob:http://localhost/mock-url';
    const revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL');

    const dispatch = jest.fn();
    const getState = () => ({
      data: {
        userContent: {
          'upload-1': { uploadId: 'upload-1', objectUrl: mockObjectUrl },
          'upload-2': { uploadId: 'upload-2' },
        },
      },
    });

    clearUserContent()(dispatch, getState);

    expect(abort1).toHaveBeenCalledTimes(1);
    expect(abort2).toHaveBeenCalledTimes(1);
    expect(ABORT_CONTROLLERS.size).toBe(0);
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith(mockObjectUrl);
    expect(dispatch).toHaveBeenCalledWith({ type: CLEAR });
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
        progress: null,
        status: 'in_progress',
        uploadId: MOCK_UPLOAD_ID,
      },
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

  describe('retry and resume', () => {
    const CHUNK_SIZE = 4;
    const NUM_CHUNKS = 3;

    const httpError = (status) => new axios.AxiosError(
      `Request failed with status code ${status}`,
      'ERR_BAD_RESPONSE',
      {},
      {},
      { data: {}, status }
    );
    const networkError = () => new axios.AxiosError('Network Error', 'ERR_NETWORK');
    const respond = (data) => Promise.resolve({ data: { data } });
    const hangUntilAborted = (config) => new Promise((_, reject) => {
      config.signal.addEventListener('abort', () => reject(new axios.CanceledError()), { once: true });
    });

    let file;
    let abortController;
    let dispatch;
    let initiate;
    let putChunk;
    let complete;
    let getStatus;
    let putSpy;
    let getSpy;

    const lastStatus = () => dispatch.mock.calls.at(-1)[0].payload;
    const putIndexes = () => putSpy.mock.calls.map(([url]) => url);
    const putContents = () => putSpy.mock.calls.map(([, chunk]) => chunk);

    beforeEach(() => {
      jest.useFakeTimers();

      file = new File(['abcdefghij'], 'test.pdf', { type: 'application/pdf' });
      jest.spyOn(file, 'slice').mockImplementation((start, end) => 'abcdefghij'.slice(start, end));
      abortController = new AbortController();
      ABORT_CONTROLLERS.set(MOCK_UPLOAD_ID, abortController);
      dispatch = jest.fn();

      initiate = jest.fn(() => respond({ chunk_size: CHUNK_SIZE, num_chunks: NUM_CHUNKS }));
      putChunk = jest.fn(() => respond({}));
      complete = jest.fn(() => respond({}));
      getStatus = jest.fn(() => respond({ chunk_size: CHUNK_SIZE, next_chunk_index: 0, num_chunks: NUM_CHUNKS }));

      jest.spyOn(axios, 'post').mockImplementation((url, body, config) =>
        (url.endsWith('/complete/') ? complete(config) : initiate(config))
      );
      putSpy = jest.spyOn(axios, 'put').mockImplementation((url, body, config) => putChunk(url, config));
      getSpy = jest.spyOn(axios, 'get').mockImplementation((url, config) => getStatus(config));
    });

    afterEach(() => {
      jest.useRealTimers();
      trackEventFactory().track.mockClear();
    });

    test('uploads a file of many chunks in order and completes', async () => {
      await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

      expect(putIndexes()).toEqual([0, 1, 2].map((index) => UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, index)));
      expect(getSpy).not.toHaveBeenCalled();
      expect(putContents()).toEqual(['abcd', 'efgh', 'ij']);
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('sends a chunk again after two 503 responses and completes with 3 sends of that chunk', async () => {
      putChunk
        .mockImplementationOnce(() => Promise.reject(httpError(503)))
        .mockImplementationOnce(() => Promise.reject(httpError(503)));
      getStatus.mockImplementation(() => respond({ next_chunk_index: 0 }));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0] + RETRY_DELAYS_MS[1]);
      await upload;

      expect(putIndexes().filter((url) => url === UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 0))).toHaveLength(3);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails after 6 sends, waiting 1, 2, 4, 8 and 16 seconds between them', async () => {
      initiate.mockImplementation(() => Promise.reject(networkError()));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(0);
      expect(initiate).toHaveBeenCalledTimes(1);

      for (const [index, delay] of RETRY_DELAYS_MS.entries()) {
        await jest.advanceTimersByTimeAsync(delay - 1);
        expect(initiate).toHaveBeenCalledTimes(index + 1);
        await jest.advanceTimersByTimeAsync(1);
        expect(initiate).toHaveBeenCalledTimes(index + 2);
      }
      await upload;

      expect(initiate).toHaveBeenCalledTimes(6);
      expect(RETRY_DELAYS_MS).toEqual([1000, 2000, 4000, 8000, 16000]);
      expect(lastStatus()).toEqual({ reason: UPLOAD_FAILURE_REASONS.UNKNOWN, status: 'failed', uploadId: MOCK_UPLOAD_ID });
      expect(trackEventFactory().track).toHaveBeenCalledWith('Chunked upload failed', 'unknown, tries: 6');
    });

    test.each([408, 500, 502, 504])('sends a request again after a %s response', async (status) => {
      complete.mockImplementationOnce(() => Promise.reject(httpError(status)));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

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
      putChunk.mockImplementationOnce(() => Promise.reject(httpError(status)));

      await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

      expect(putSpy).toHaveBeenCalledTimes(1);
      expect(getSpy).not.toHaveBeenCalled();
      expect(lastStatus()).toEqual({ reason, status: 'failed', uploadId: MOCK_UPLOAD_ID });
      expect(trackEventFactory().track).toHaveBeenCalledWith('Chunked upload failed', `${reason}, tries: 1`);
    });

    test('sends a request again when its DAS envelope code is 503 under an HTTP 400', async () => {
      const error = httpError(400);
      error.response.data = { status: { code: 503 } };
      complete.mockImplementationOnce(() => Promise.reject(error));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(complete).toHaveBeenCalledTimes(2);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails at once when its DAS envelope code is 413 under an HTTP 500', async () => {
      const error = httpError(500);
      error.response.data = { status: { code: 413 } };
      putChunk.mockImplementationOnce(() => Promise.reject(error));

      await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

      expect(putSpy).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({ reason: UPLOAD_FAILURE_REASONS.TOO_LARGE, status: 'failed', uploadId: MOCK_UPLOAD_ID });
    });

    test('stops without a failure when the upload is aborted during a wait', async () => {
      initiate.mockImplementation(() => Promise.reject(networkError()));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0] / 2);
      removeFile(MOCK_UPLOAD_ID)(jest.fn(), () => ({ data: { userContent: {} } }));
      await upload;
      await jest.advanceTimersByTimeAsync(60 * 1000);

      expect(initiate).toHaveBeenCalledTimes(1);
      expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({
        payload: expect.objectContaining({ status: 'failed' }),
      }));
      expect(trackEventFactory().track).not.toHaveBeenCalled();
    });

    test('continues from the first chunk DAS has not received after a dropped connection', async () => {
      putChunk.mockImplementation((url) => (url === UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 1) && putChunk.mock.calls.length === 2
        ? Promise.reject(networkError())
        : respond({})));
      getStatus.mockImplementation(() => respond({ next_chunk_index: 2 }));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(getSpy).toHaveBeenCalledTimes(1);
      expect(getSpy).toHaveBeenCalledWith(CHUNKED_UPLOAD_STATUS_API_URL(MOCK_UPLOAD_ID), expect.anything());
      expect(putIndexes()).toEqual([0, 1, 2].map((index) => UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, index)));
      expect(putContents()).toEqual(['abcd', 'efgh', 'ij']);
      expect(lastStatus().status).toBe('complete');
    });

    test('gives the next chunk its own 5 retries after DAS reports it stored the chunk that failed', async () => {
      let chunkTwoSends = 0;
      putChunk.mockImplementation((url) => {
        if (url === UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 1)) {
          return Promise.reject(networkError());
        }
        if (url === UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, 2)) {
          chunkTwoSends++;

          return chunkTwoSends <= 5 ? Promise.reject(httpError(503)) : respond({});
        }

        return respond({});
      });
      getStatus.mockImplementation(() => respond({ next_chunk_index: 2 }));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0] + RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0));
      await upload;

      expect(chunkTwoSends).toBe(6);
      expect(lastStatus().status).toBe('complete');
    });

    test('resumes a one-chunk upload whose chunk reached DAS before the connection dropped', async () => {
      initiate.mockImplementation(() => respond({ chunk_size: SUGGESTED_CHUNK_SIZE, num_chunks: 1 }));
      putChunk.mockImplementationOnce(() => Promise.reject(networkError()));
      getStatus.mockImplementation(() => respond({ next_chunk_index: 1 }));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(putSpy).toHaveBeenCalledTimes(1);
      expect(complete).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('resumes from the status read after it recovers from a 503', async () => {
      putChunk.mockImplementationOnce(() => Promise.reject(networkError()));
      getStatus
        .mockImplementationOnce(() => Promise.reject(httpError(503)))
        .mockImplementation(() => respond({ next_chunk_index: 1 }));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      expect(putSpy).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[1]);
      await upload;

      expect(getSpy).toHaveBeenCalledTimes(2);
      expect(putIndexes()).toEqual([0, 1, 2].map((index) => UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, index)));
      expect(putContents()).toEqual(['abcd', 'efgh', 'ij']);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails once without completing when every status read fails', async () => {
      putChunk.mockImplementationOnce(() => Promise.reject(networkError()));
      getStatus.mockImplementation(() => Promise.reject(httpError(503)));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0));
      await upload;

      expect(putSpy).toHaveBeenCalledTimes(1);
      expect(getSpy).toHaveBeenCalledTimes(5);
      expect(complete).not.toHaveBeenCalled();
      expect(lastStatus()).toEqual({ reason: UPLOAD_FAILURE_REASONS.UNKNOWN, status: 'failed', uploadId: MOCK_UPLOAD_ID });
      expect(trackEventFactory().track).toHaveBeenCalledTimes(1);
    });

    test('reads the community status route for a community upload', async () => {
      putChunk.mockImplementationOnce(() => Promise.reject(networkError()));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch, MOCK_COMMUNITY_INPUT_VALUE);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(getSpy).toHaveBeenCalledWith(
        COMMUNITY_CHUNKED_UPLOAD_STATUS_API_URL(MOCK_COMMUNITY_INPUT_VALUE, MOCK_UPLOAD_ID),
        expect.objectContaining({ skipAuth: true })
      );
    });

    test.each([403, 404])('fails at once when the status read before a new send gets %s', async (status) => {
      putChunk.mockImplementationOnce(() => Promise.reject(networkError()));
      getStatus.mockImplementation(() => Promise.reject(httpError(status)));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(getSpy).toHaveBeenCalledTimes(1);
      expect(putSpy).toHaveBeenCalledTimes(1);
      expect(lastStatus()).toEqual({ reason: UPLOAD_FAILURE_REASONS.UNKNOWN, status: 'failed', uploadId: MOCK_UPLOAD_ID });
    });

    test('continues the session from the status read when a re-sent initiate gets 409', async () => {
      initiate
        .mockImplementationOnce(() => Promise.reject(networkError()))
        .mockImplementationOnce(() => Promise.reject(httpError(409)));
      getStatus.mockImplementation(() => respond({ chunk_size: CHUNK_SIZE, next_chunk_index: 1, num_chunks: NUM_CHUNKS }));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(putIndexes()).toEqual([1, 2].map((index) => UPLOAD_CHUNK_API_URL(MOCK_UPLOAD_ID, index)));
      expect(putContents()).toEqual(['efgh', 'ij']);
      expect(lastStatus().status).toBe('complete');
    });

    test('fails on a 409 to the first initiate', async () => {
      initiate.mockImplementationOnce(() => Promise.reject(httpError(409)));

      await startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);

      expect(getSpy).not.toHaveBeenCalled();
      expect(lastStatus().status).toBe('failed');
    });

    test('completes when a re-sent complete gets 409', async () => {
      complete
        .mockImplementationOnce(() => Promise.reject(networkError()))
        .mockImplementationOnce(() => Promise.reject(httpError(409)));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(complete).toHaveBeenCalledTimes(2);
      expect(lastStatus()).toEqual({ progress: 1, status: 'complete', uploadId: MOCK_UPLOAD_ID });
    });

    test('fails when a re-sent complete gets 404', async () => {
      complete
        .mockImplementationOnce(() => Promise.reject(networkError()))
        .mockImplementationOnce(() => Promise.reject(httpError(404)));

      const upload = startChunkedUpload(file, MOCK_UPLOAD_ID, dispatch);
      await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
      await upload;

      expect(complete).toHaveBeenCalledTimes(2);
      expect(lastStatus()).toEqual({ reason: UPLOAD_FAILURE_REASONS.UNKNOWN, status: 'failed', uploadId: MOCK_UPLOAD_ID });
    });

    test('cancels and sends again a request with no upload progress for 120 seconds', async () => {
      putChunk.mockImplementationOnce((url, config) => hangUntilAborted(config));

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
      putChunk.mockImplementationOnce((url, config) => new Promise((resolve, reject) => {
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
      putChunk.mockImplementationOnce((url, config) => hangUntilAborted(config));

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

  describe('userContentReducer', () => {
    test('returns the initial state', async () => {
      expect(userContentReducer(undefined, {})).toEqual(INITIAL_STATE);
    });

    test('handles a CLEAR_USER_CONTENT action', () => {
      const state = {
        [MOCK_UPLOAD_ID]: {
          filename: 'test.pdf',
          fileType: 'application/pdf',
          progress: 0.5,
          status: 'in_progress',
          uploadId: MOCK_UPLOAD_ID,
        },
      };

      expect(userContentReducer(state, { type: CLEAR })).toEqual(INITIAL_STATE);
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
