import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

import { API_URL, API_V2_URL } from '../../constants';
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
export const USERCONTENT_API_URL = (uploadId) => `${API_URL}usercontent/${uploadId}/`;

export const ABORT_CONTROLLERS = new Map();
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
export const abortAllUploads = () => (dispatch, getState) => {
  ABORT_CONTROLLERS.forEach((controller) => controller.abort());
  ABORT_CONTROLLERS.clear();

  Object.values(getState().data.userContent ?? {}).forEach((upload) => {
    if (upload.objectUrl) {
      URL.revokeObjectURL(upload.objectUrl);
    }
  });
};

// Event and patrol attachments upload under their view's owner id, so a form
// that clears its own uploads (no owner) never stops one of theirs.
export const clearUserContent = (ownerId = null) => (dispatch, getState) => {
  const userContent = getState().data.userContent ?? {};
  Object.values(userContent).forEach((upload) => {
    if (upload.ownerId === ownerId) {
      ABORT_CONTROLLERS.get(upload.uploadId)?.abort();
      ABORT_CONTROLLERS.delete(upload.uploadId);

      if (upload.objectUrl) {
        URL.revokeObjectURL(upload.objectUrl);
      }
    }
  });

  dispatch({ payload: { ownerId }, type: CLEAR });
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
  if (error?.isInactivityTimeout) {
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

// Only upload progress restarts the timer, so server time after the body is sent counts as a stall.
const sendWithInactivityTimeout = async (makeRequest, uploadSignal) => {
  const requestAbortController = new AbortController();
  const abortRequest = () => requestAbortController.abort();
  if (uploadSignal.aborted) {
    abortRequest();
  } else {
    uploadSignal.addEventListener('abort', abortRequest, { once: true });
  }

  let hasTimedOut = false;
  let timer;
  const restartTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      hasTimedOut = true;
      abortRequest();
    }, INACTIVITY_TIMEOUT_MS);
  };

  restartTimer();
  try {
    return await makeRequest({ onUploadProgress: restartTimer, signal: requestAbortController.signal });
  } catch (error) {
    // axios reports the timer's abort as a cancel too.
    if (hasTimedOut && !uploadSignal.aborted) {
      error.isInactivityTimeout = true;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    uploadSignal.removeEventListener('abort', abortRequest);
  }
};

const withRetry = async (attempt, uploadSignal) => {
  for (let sendIndex = 0; sendIndex <= RETRY_DELAYS_MS.length; sendIndex++) {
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

  const sendRequest = (makeRequest) => sendWithInactivityTimeout(
    (config) => makeRequest({ ...requestConfig, ...config }),
    abortController.signal
  );

  const getSessionStatus = async () => {
    const response = await sendRequest((config) => axios.get(endpoints.statusUrl, config));

    return response.data.data;
  };

  // A community visitor has no route to read a stored file.
  const isFileStored = async () => {
    if (communityInputValue) {
      return false;
    }

    try {
      await sendRequest((config) => axios.get(USERCONTENT_API_URL(uploadId), {
        ...config,
        headers: { Range: 'bytes=0-0' },
      }));

      return true;
    } catch (error) {
      if (getStatusCode(error) === 404) {
        return false;
      }
      throw error;
    }
  };

  try {
    const session = await withRetry(async (sendIndex) => {
      try {
        const response = await sendRequest((config) => axios.post(
          endpoints.initiateUrl,
          { chunk_size: SUGGESTED_CHUNK_SIZE, filename: file.name, id: uploadId, size: file.size },
          config
        ));

        return response.data.data;
      } catch (error) {
        // A 409 on a re-send means the first initiate reached DAS.
        if (sendIndex > 0 && getStatusCode(error) === 409) {
          return getSessionStatus();
        }
        throw error;
      }
    }, abortController.signal);

    let chunkIndex = session.next_chunk_index ?? 0;

    dispatch({ payload: { progress: 0, status: 'in_progress', uploadId }, type: SET_CHUNKED_UPLOAD_STATUS });

    const uploadChunk = (attemptedChunkIndex) => async (sendIndex) => {
      // Skips sending again a chunk DAS stored before the failure.
      if (sendIndex > 0) {
        const { next_chunk_index: nextChunkIndex } = await getSessionStatus();
        if (nextChunkIndex > attemptedChunkIndex) {
          return nextChunkIndex;
        }
      }

      const chunkOffset = attemptedChunkIndex * session.chunk_size;
      await sendRequest((config) => axios.put(
        endpoints.getChunkUrl(attemptedChunkIndex),
        file.slice(chunkOffset, chunkOffset + session.chunk_size),
        { ...config, headers: { 'Content-Type': 'application/octet-stream' } }
      ));

      return attemptedChunkIndex + 1;
    };

    while (chunkIndex < session.num_chunks) {
      chunkIndex = await withRetry(uploadChunk(chunkIndex), abortController.signal);

      dispatch({
        payload: { progress: chunkIndex / session.num_chunks, status: 'in_progress', uploadId },
        type: SET_CHUNKED_UPLOAD_STATUS,
      });
    }

    await withRetry(async (sendIndex) => {
      try {
        await sendRequest((config) => axios.post(endpoints.completeUrl, {}, config));
      } catch (error) {
        // On a re-send, a 409 or a missing session can mean the first complete stored the file.
        const statusCode = getStatusCode(error);
        const isAlreadyStored = sendIndex > 0
          && (statusCode === 409 || (statusCode === 404 && await isFileStored()));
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

      dispatch({
        payload: { reason, status: 'failed', tries: error?.tries ?? 1, uploadId },
        type: SET_CHUNKED_UPLOAD_STATUS,
      });
    }
  } finally {
    ABORT_CONTROLLERS.delete(uploadId);
  }
};

export const uploadFile = (file, communityInputValue = null, ownerId = null) => (dispatch) => {
  const uploadId = uuidv4();

  dispatch({
    payload: {
      filename: file.name,
      fileType: file.type,
      objectUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      ownerId,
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
    return Object.fromEntries(
      Object.entries(state).filter(([, upload]) => upload.ownerId !== action.payload.ownerId)
    );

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
