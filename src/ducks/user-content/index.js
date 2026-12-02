import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

import { API_URL, API_V2_URL } from '../../constants';
import { FILE_UPLOAD_CATEGORY, trackEventFactory } from '../../utils/analytics';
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
const fileUploadTracker = trackEventFactory(FILE_UPLOAD_CATEGORY);
// A request whose upload stalls this long is cancelled and sent again.
export const INACTIVITY_TIMEOUT_MS = 120 * 1000;
// Waits between sends of a failed request: at most 6 sends.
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

// A user cancel or any other 4xx cannot succeed when sent again.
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

// Progress restarts the timer, so only a request that moves no data times out.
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
    // axios reports the timer's abort as a cancel too.
    if (inactivityTimeout && !uploadSignal.aborted) {
      error.inactivityTimeout = true;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    uploadSignal.removeEventListener('abort', abortRequest);
  }
};

const withRetry = async (attempt, uploadSignal) => {
  for (let sendIndex = 0; ; sendIndex++) {
    try {
      return await attempt(sendIndex);
    } catch (error) {
      error.tries = sendIndex + 1;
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

  const send = (request) => sendWithInactivityTimeout(request, abortController.signal);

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
        // A 409 on a re-send means the first initiate reached DAS.
        if (sendIndex > 0 && getStatusCode(error) === 409) {
          return getSessionStatus();
        }
        throw error;
      }
    }, abortController.signal);

    let chunkIndex = session.next_chunk_index;

    dispatch({ payload: { progress: 0, status: 'in_progress', uploadId }, type: SET_CHUNKED_UPLOAD_STATUS });

    const uploadNextChunk = async (sendIndex) => {
      const attemptedChunkIndex = chunkIndex;
      // DAS rejects a chunk past the ones it has.
      if (sendIndex > 0) {
        chunkIndex = (await getSessionStatus()).next_chunk_index;
      }

      // A higher index means only the chunk's response was lost.
      if (chunkIndex <= attemptedChunkIndex) {
        const chunkOffset = chunkIndex * session.chunk_size;

        await send((config) => axios.put(
          endpoints.getChunkUrl(chunkIndex),
          file.slice(chunkOffset, chunkOffset + session.chunk_size),
          { headers: { 'Content-Type': 'application/octet-stream' }, ...requestConfig, ...config }
        ));

        chunkIndex++;
      }
    };

    while (chunkIndex < session.num_chunks) {
      await withRetry(uploadNextChunk, abortController.signal);

      dispatch({
        payload: { progress: chunkIndex / session.num_chunks, status: 'in_progress', uploadId },
        type: SET_CHUNKED_UPLOAD_STATUS,
      });
    }

    await withRetry(async (sendIndex) => {
      try {
        await send((config) => axios.post(endpoints.completeUrl, {}, { ...requestConfig, ...config }));
      } catch (error) {
        // A 409 on a re-send means the first complete stored the file.
        const isAlreadyStored = sendIndex > 0 && getStatusCode(error) === 409;
        if (!isAlreadyStored) {
          throw error;
        }
      }
    }, abortController.signal);

    dispatch({ payload: { progress: 1, status: 'complete', uploadId }, type: SET_CHUNKED_UPLOAD_STATUS });
  } catch (error) {
    if (!abortController.signal.aborted) {
      console.warn('error uploading the file', error);

      const reason = UPLOAD_FAILURE_REASONS_BY_STATUS_CODE[getStatusCode(error)] ?? UPLOAD_FAILURE_REASONS.UNKNOWN;

      fileUploadTracker.track('Chunked upload failed', `${reason}, tries: ${error?.tries ?? 1}`);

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
