import axios, { CanceledError, CancelToken, isCancel } from 'axios';
import i18next from 'i18next';

import { FILE_DOWNLOAD_CATEGORY, trackEventFactory } from './analytics';
import { showToast } from './toast';
const { get } = axios;

export const DOWNLOAD_RETRY_DELAYS = [1000, 2000, 4000];
export const DOWNLOAD_STALL_TIMEOUT = 30000;
export const OBJECT_URL_REVOKE_DELAY = 40000;

const RETRYABLE_CLIENT_STATUSES = new Set([408, 429]);

const downloadTracker = trackEventFactory(FILE_DOWNLOAD_CATEGORY);

const clickDownloadLink = (href, filename) => {
  const link = document.createElement('a');

  link.href = href;
  link.setAttribute('download', filename);

  document.body.appendChild(link);

  link.click();

  link.remove();
};

const triggerBlobDownload = (blob, filename) => {
  const objectUrl = window.URL.createObjectURL(blob);

  clickDownloadLink(objectUrl, filename);

  // Safari can cancel a save whose object URL goes before it reads the blob.
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), OBJECT_URL_REVOKE_DELAY);
};

export const saveObjectUrlAsFile = (objectUrl, filename) => clickDownloadLink(objectUrl, filename);

const getHeader = (headers, name) => headers?.[name] ?? headers?.[name.toLowerCase()];

// das hides Content-Range from other origins, so those never resume.
const isSameOrigin = (url) => new URL(url, window.location.href).origin === window.location.origin;

const isClientError = (error) => error.response?.status >= 400
  && error.response.status < 500
  && !RETRYABLE_CLIENT_STATUSES.has(error.response.status);

const waitForAbortOr = (signal, subscribe) => new Promise((resolve) => {
  if (signal?.aborted) {
    resolve();
  } else {
    const onAbort = () => {
      unsubscribe();
      resolve();
    };
    const unsubscribe = subscribe(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    });

    signal?.addEventListener('abort', onAbort);
  }
});

const wait = (ms, signal) => waitForAbortOr(signal, (done) => {
  const timeout = setTimeout(done, ms);

  return () => clearTimeout(timeout);
});

// A retry while the browser knows it is offline would only fail again.
const waitForOnline = (signal) => navigator.onLine ? Promise.resolve() : waitForAbortOr(signal, (done) => {
  window.addEventListener('online', done, { once: true });

  return () => window.removeEventListener('online', done);
});

const parseContentRange = (contentRange) => {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange ?? '');

  return match ? { end: Number(match[2]), start: Number(match[1]), total: Number(match[3]) } : null;
};

const describeFile = (url, headers) => {
  const encoding = getHeader(headers, 'Content-Encoding');
  // The browser decodes an encoded body, so its byte count matches no range.
  const isEncoded = !!encoding && encoding !== 'identity';
  const contentLength = Number(getHeader(headers, 'Content-Length'));
  const validator = getHeader(headers, 'ETag') || getHeader(headers, 'Last-Modified');

  return {
    canResume: !!validator && !isEncoded && isSameOrigin(url),
    contentType: getHeader(headers, 'Content-Type'),
    filename: getHeader(headers, 'x-das-download-filename'),
    total: !isEncoded && contentLength > 0 ? contentLength : null,
    validator,
  };
};

const readStream = async (stream, onChunk) => {
  const reader = stream.getReader();

  let result = await reader.read();
  while (!result.done) {
    onChunk(result.value);

    result = await reader.read();
  }
};

const fetchWithResume = async (url, { onProgress, signal }) => {
  let chunks = [];
  let file = null;
  let received = 0;
  let retry = 0;

  for (;;) {
    const attemptController = new AbortController();
    const abortAttempt = () => attemptController.abort();
    const receivedBefore = received;
    let isStalled = false;
    let stallTimeout;

    const restartStallTimeout = () => {
      clearTimeout(stallTimeout);
      stallTimeout = setTimeout(() => {
        isStalled = true;
        attemptController.abort();
      }, DOWNLOAD_STALL_TIMEOUT);
    };

    signal?.addEventListener('abort', abortAttempt);

    try {
      restartStallTimeout();

      const isResuming = received > 0 && file.canResume;
      const response = await get(url, {
        adapter: 'fetch',
        headers: isResuming ? { 'If-Range': file.validator, Range: `bytes=${received}-` } : {},
        responseType: 'stream',
        signal: attemptController.signal,
      });

      const range = parseContentRange(getHeader(response.headers, 'Content-Range'));
      const isNextPart = isResuming && range?.start === received && range.total === file.total;

      // A part that does not start at the next byte cannot be joined.
      if (isResuming && response.status === 206 && !isNextPart) {
        await response.data.cancel();

        chunks = [];
        file = { ...file, canResume: false };
        received = 0;

        continue;
      }

      // Anything but the next part is the whole file, maybe a new version.
      if (!isNextPart) {
        chunks = [];
        file = describeFile(url, response.headers);
        received = 0;
      }

      onProgress?.(received, file.total);

      await readStream(response.data, (chunk) => {
        restartStallTimeout();

        chunks.push(chunk);
        received += chunk.byteLength;

        onProgress?.(received, file.total);
      });

      // A connection that closes early can still end the body without an error.
      if (file.total !== null && received !== file.total) {
        throw new Error('The download ended before the whole file arrived');
      }

      return { blob: new Blob(chunks, { type: file.contentType }), filename: file.filename };
    } catch (error) {
      if (signal?.aborted) {
        throw new CanceledError();
      }

      const failure = isStalled ? new Error('The download stopped receiving data') : error;
      if (isCancel(failure) || isClientError(failure)) {
        throw failure;
      }

      // Only an attempt that received nothing uses up a retry.
      if (received > receivedBefore) {
        retry = 0;
      }

      if (retry >= DOWNLOAD_RETRY_DELAYS.length) {
        throw failure;
      }

      if (!file?.canResume) {
        chunks = [];
        received = 0;
      }

      downloadTracker.track('Retry download', `Retry ${retry + 1}`);

      await waitForOnline(signal);
      await wait(DOWNLOAD_RETRY_DELAYS[retry], signal);

      if (signal?.aborted) {
        throw new CanceledError();
      }

      retry += 1;
    } finally {
      clearTimeout(stallTimeout);
      signal?.removeEventListener('abort', abortAttempt);
    }
  }
};

const showDownloadErrorToast = (error, filename) => {
  const t = i18next.getFixedT(null, 'utils', 'downloadFileWithResume');

  // No retry fixes a refused or missing file, so it gets no message.
  if (!error.response) {
    showToast({ message: t('connectionErrorMessage', { fileName: filename ?? '' }), toastConfig: { type: 'error' } });
  } else if (!isClientError(error)) {
    showToast({ message: t('serverErrorMessage', { fileName: filename ?? '' }), toastConfig: { type: 'error' } });
  }
};

export const downloadFileWithResume = async (url, { filename = null, onProgress, signal } = {}) => {
  let file;
  try {
    file = await fetchWithResume(url, { onProgress, signal });
  } catch (error) {
    if (!isCancel(error)) {
      downloadTracker.track(
        'Download failed',
        error.response?.status ? `Status ${error.response.status}` : 'Network error'
      );

      showDownloadErrorToast(error, filename);
    }

    throw error;
  }

  triggerBlobDownload(file.blob, filename || file.filename);
};

export const downloadFileFromUrl = async (
  url,
  { params = {}, filename = null } = {},
  { token: cancelToken } = CancelToken.source()
) => {
  const response = await get(url, { cancelToken, params, responseType: 'blob' });

  triggerBlobDownload(
    new Blob([response.data], { type: getHeader(response.headers, 'Content-Type') }),
    filename || getHeader(response.headers, 'x-das-download-filename')
  );
};

export const downloadJsonAsFile = (data, filename) => {
  triggerBlobDownload(new Blob([JSON.stringify(data)], { type: 'application/json' }), filename);
};
