import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

import { API_URL, API_V2_URL } from '../../constants';
import { FILE_UPLOAD_CATEGORY, trackEvent } from '../../utils/analytics';
import globallyResettableReducer from '../../reducers/global-resettable';

const COMMUNITY_API_URL = (communityValue) => `${API_V2_URL}community/${encodeURIComponent(communityValue)}/`;

export const COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL = (communityValue, uploadId) =>
  `${COMMUNITY_API_URL(communityValue)}usercontent/chunked-uploads/${uploadId}/complete/`;
export const COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL = (communityValue) =>
  `${COMMUNITY_API_URL(communityValue)}usercontent/chunked-uploads/`;
export const COMMUNITY_UPLOAD_CHUNK_API_URL = (communityValue, uploadId, chunkIndex) =>
  `${COMMUNITY_API_URL(communityValue)}usercontent/chunked-uploads/${uploadId}/chunks/${chunkIndex}/`;
export const COMMUNITY_CHUNKED_UPLOAD_STATUS_API_URL = (communityValue, uploadId) =>
  `${COMMUNITY_API_URL(communityValue)}usercontent/chunked-uploads/${uploadId}/`;
export const CHUNKED_UPLOAD_STATUS_API_URL = (uploadId) => `${API_URL}usercontent/chunked-uploads/${uploadId}/`;
export const COMPLETE_CHUNKED_UPLOAD_API_URL = (uploadId) => `${API_URL}usercontent/chunked-uploads/${uploadId}/complete/`;
export const INITIATE_CHUNKED_UPLOAD_API_URL = `${API_URL}usercontent/chunked-uploads/`;
export const UPLOAD_CHUNK_API_URL = (uploadId, chunkIndex) => `${API_URL}usercontent/chunked-uploads/${uploadId}/chunks/${chunkIndex}/`;

export const ABORT_CONTROLLERS = new Map();
// A request with no upload progress for this long is cancelled and sent again.
export const INACTIVITY_TIMEOUT_MS = 120 * 1000;
// Waits before each new send of a failed request: at most 6 sends in total.
export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 16000];
export const SUGGESTED_CHUNK_SIZE = 1024 * 1024; // 1 MiB
export const UPLOAD_FAILURE_REASONS = {
  TOO_LARGE: 'tooLarge',
  TOO_MANY_REQUESTS: 'tooManyRequests',
  UNKNOWN: 'unknown',
  UNSUPPORTED_TYPE: 'unsupportedType',
};

const UPLOAD_FAILURE_REASONS_BY_STATUS_CODE = {
  413: UPLOAD_FAILURE_REASONS.TOO_LARGE,
  415: UPLOAD_FAILURE_REASONS.UNSUPPORTED_TYPE,
  429: UPLOAD_FAILURE_REASONS.TOO_MANY_REQUESTS,
};

// Actions
export const CLEAR = 'USER_CONTENT.CLEAR';
export const REMOVE_UPLOAD = 'USER_CONTENT.REMOVE_UPLOAD';
export const SET_CHUNKED_UPLOAD_STATUS = 'USER_CONTENT.SET_CHUNKED_UPLOAD_STATUS';

// Action creators
export const clearUserContent = () => (dispatch, getState) => {
  ABORT_CONTROLLERS.forEach((controller) => controller.abort());
  ABORT_CONTROLLERS.clear();

  const userContent = getState().data.userContent ?? {};
  Object.values(userContent).forEach((upload) => {
    if (upload.objectUrl) {
      URL.revokeObjectURL(upload.objectUrl);
    }
  });

  dispatch({ type: CLEAR });
};

export const removeFile = (uploadId) => (dispatch, getState) => {
  ABORT_CONTROLLERS.get(uploadId)?.abort();
  ABORT_CONTROLLERS.delete(uploadId);

  const { objectUrl } = getState().data.userContent[uploadId] ?? {};
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
  }

  dispatch({ payload: { uploadId }, type: REMOVE_UPLOAD });
};

// The DAS envelope carries the real code when the HTTP status is a generic
// one. utils/request.js resolves the pair the same way.
const getStatusCode = (error) => error?.response?.data?.status?.code ?? error?.response?.status;

// Only a lost connection, a timeout, a 408 or a 5xx can succeed when sent again. A cancel
// (the user removed the file, or signed out) and any other 4xx fail at once.
const isRetryable = (error) => {
  if (error?.inactivityTimeout) {
    return true;
  }
  if (axios.isCancel(error) || !axios.isAxiosError(error)) {
    return false;
  }
  if (!error.response) {
    return true;
  }

  const statusCode = getStatusCode(error);

  return statusCode === 408 || statusCode >= 500;
};

const wait = (milliseconds, signal) => new Promise((resolve) => {
  const onAbort = () => {
    clearTimeout(timeout);
    resolve();
  };
  const timeout = setTimeout(() => {
    signal.removeEventListener('abort', onAbort);
    resolve();
  }, milliseconds);

  signal.addEventListener('abort', onAbort, { once: true });
});

// Sends one request that is cancelled when the upload is, or when no bytes move for
// INACTIVITY_TIMEOUT_MS. Each progress event restarts the timer, so a slow request that
// still moves data is never cancelled, and the last one (100%) gives the wait for the
// response its own full period.
const sendWithInactivityTimeout = async (send, uploadSignal) => {
  const requestAbortController = new AbortController();
  const abortRequest = () => requestAbortController.abort();
  if (uploadSignal.aborted) {
    abortRequest();
  } else {
    uploadSignal.addEventListener('abort', abortRequest, { once: true });
  }

  let inactivityTimeout = false;
  let timer;
  const restartTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      inactivityTimeout = true;
      abortRequest();
    }, INACTIVITY_TIMEOUT_MS);
  };

  restartTimer();
  try {
    return await send({ onUploadProgress: restartTimer, signal: requestAbortController.signal });
  } catch (error) {
    // axios reports the timer's abort as a cancel too, so it is marked to be retried.
    if (inactivityTimeout && !uploadSignal.aborted) {
      error.inactivityTimeout = true;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    uploadSignal.removeEventListener('abort', abortRequest);
  }
};

// Calls attempt(sendIndex) until it resolves, waiting RETRY_DELAYS_MS between sends.
// A failure that cannot succeed when sent again is thrown at once, with the send count.
const withRetry = async (attempt, uploadSignal) => {
  for (let sendIndex = 0; ; sendIndex++) {
    try {
      return await attempt(sendIndex);
    } catch (error) {
      error.sends = sendIndex + 1;
      if (uploadSignal.aborted || sendIndex >= RETRY_DELAYS_MS.length || !isRetryable(error)) {
        throw error;
      }

      await wait(RETRY_DELAYS_MS[sendIndex], uploadSignal);
      if (uploadSignal.aborted) {
        throw error;
      }
    }
  }
};

export const startChunkedUpload = async (file, uploadId, dispatch, communityInputValue = null) => {
  const abortController = ABORT_CONTROLLERS.get(uploadId);
  const { signal } = abortController;

  // A community visitor is anonymous and has no session to renew, so a 401 here
  // must skip the auth recovery that would otherwise sign them out mid-form.
  const requestConfig = communityInputValue ? { skipAuth: true } : {};

  const endpoints = communityInputValue
    ? {
      completeUrl: COMMUNITY_COMPLETE_CHUNKED_UPLOAD_API_URL(communityInputValue, uploadId),
      getChunkUrl: (chunkIndex) => COMMUNITY_UPLOAD_CHUNK_API_URL(communityInputValue, uploadId, chunkIndex),
      initiateUrl: COMMUNITY_INITIATE_CHUNKED_UPLOAD_API_URL(communityInputValue),
      statusUrl: COMMUNITY_CHUNKED_UPLOAD_STATUS_API_URL(communityInputValue, uploadId),
    }
    : {
      completeUrl: COMPLETE_CHUNKED_UPLOAD_API_URL(uploadId),
      getChunkUrl: (chunkIndex) => UPLOAD_CHUNK_API_URL(uploadId, chunkIndex),
      initiateUrl: INITIATE_CHUNKED_UPLOAD_API_URL,
      statusUrl: CHUNKED_UPLOAD_STATUS_API_URL(uploadId),
    };

  const send = (request) => sendWithInactivityTimeout(request, signal);

  // DAS reports the first chunk it has not received yet, which is where a resumed upload continues.
  const getSessionStatus = async () => {
    const response = await send((config) => axios.get(endpoints.statusUrl, { ...requestConfig, ...config }));

    return response.data.data;
  };

  try {
    const session = await withRetry(async (sendIndex) => {
      try {
        const response = await send((config) => axios.post(
          endpoints.initiateUrl,
          { chunk_size: SUGGESTED_CHUNK_SIZE, filename: file.name, id: uploadId, size: file.size },
          { ...requestConfig, ...config }
        ));

        return { ...response.data.data, next_chunk_index: 0 };
      } catch (error) {
        // A 409 on a re-sent initiate means the first one reached DAS: continue that session.
        if (sendIndex > 0 && getStatusCode(error) === 409) {
          return getSessionStatus();
        }
        throw error;
      }
    }, signal);

    const { chunk_size: chunkSize, num_chunks: numChunks } = session;
    let chunkIndex = session.next_chunk_index;

    dispatch({ payload: { progress: 0, status: 'in_progress', uploadId }, type: SET_CHUNKED_UPLOAD_STATUS });

    const uploadNextChunk = async (sendIndex) => {
      // DAS rejects a chunk past the ones it has, so every new send starts from its index.
      if (sendIndex > 0) {
        chunkIndex = (await getSessionStatus()).next_chunk_index;
        if (chunkIndex >= numChunks) {
          return;
        }
      }

      const chunkOffset = chunkIndex * chunkSize;
      const chunk = file.slice(chunkOffset, chunkOffset + chunkSize);

      await send((config) => axios.put(
        endpoints.getChunkUrl(chunkIndex),
        chunk,
        { headers: { 'Content-Type': 'application/octet-stream' }, ...requestConfig, ...config }
      ));

      chunkIndex++;
    };

    while (chunkIndex < numChunks) {
      await withRetry(uploadNextChunk, signal);

      dispatch({
        payload: { progress: chunkIndex / numChunks, status: 'in_progress', uploadId },
        type: SET_CHUNKED_UPLOAD_STATUS,
      });
    }

    await withRetry(async (sendIndex) => {
      try {
        await send((config) => axios.post(endpoints.completeUrl, {}, { ...requestConfig, ...config }));
      } catch (error) {
        // A 409 on a re-sent complete means the first one stored the file. A 404 cannot tell a
        // stored file from an expired session, so it fails and the user picks the file again.
        if (sendIndex > 0 && getStatusCode(error) === 409) {
          return;
        }
        throw error;
      }
    }, signal);

    dispatch({ payload: { progress: 1, status: 'complete', uploadId }, type: SET_CHUNKED_UPLOAD_STATUS });
  } catch (error) {
    if (!signal.aborted) {
      const reason = UPLOAD_FAILURE_REASONS_BY_STATUS_CODE[getStatusCode(error)] ?? UPLOAD_FAILURE_REASONS.UNKNOWN;

      trackEvent(FILE_UPLOAD_CATEGORY, 'Chunked upload failed', `${reason}, sends: ${error?.sends ?? 1}`);

      dispatch({ payload: { reason, status: 'failed', uploadId }, type: SET_CHUNKED_UPLOAD_STATUS });
    }
  } finally {
    ABORT_CONTROLLERS.delete(uploadId);
  }
};

export const uploadFile = (file, communityInputValue = null) => (dispatch) => {
  const uploadId = uuidv4();

  dispatch({
    payload: {
      filename: file.name,
      fileType: file.type,
      objectUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      progress: null,
      status: 'in_progress',
      uploadId,
    },
    type: SET_CHUNKED_UPLOAD_STATUS,
  });

  const abortController = new AbortController();
  ABORT_CONTROLLERS.set(uploadId, abortController);

  startChunkedUpload(file, uploadId, dispatch, communityInputValue);

  return uploadId;
};

// Reducer
export const INITIAL_STATE = {};

const userContentReducer = (state, action) => {
  switch (action.type) {
  case CLEAR:
    return INITIAL_STATE;

  case REMOVE_UPLOAD: {
    const { [action.payload.uploadId]: _, ...rest } = state;

    return rest;
  }

  case SET_CHUNKED_UPLOAD_STATUS:
    return {
      ...state,
      [action.payload.uploadId]: {
        ...state[action.payload.uploadId],
        ...action.payload,
      },
    };

  default:
    return state;
  }
};

export default globallyResettableReducer(userContentReducer, INITIAL_STATE);
