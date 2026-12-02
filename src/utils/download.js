import axios, { CancelToken, isCancel } from 'axios';
import i18next from 'i18next';

import { FILE_DOWNLOAD_CATEGORY, trackEventFactory } from './analytics';
import { showToast } from './toast';
import { uuid } from './string';
const { get } = axios;

export const DOWNLOAD_PART_SIZE = 4 * 1024 * 1024;
export const DOWNLOAD_RETRY_DELAYS = [1000, 2000, 4000];

const downloadTracker = trackEventFactory(FILE_DOWNLOAD_CATEGORY);

const triggerBlobDownload = (blob, filename) => {
  const link = document.createElement('a');

  const objectUrl = window.URL.createObjectURL(blob);

  link.href = objectUrl;
  link.id = uuid();
  link.setAttribute('download', filename);

  document.body.appendChild(link);

  link.click();

  URL.revokeObjectURL(objectUrl);

  document.body.removeChild(document.getElementById(link.id));
};

const getHeader = (headers = {}, name) => headers[name] ?? headers[name.toLowerCase()];

// das hides Content-Range from other origins, so those get one plain GET.
const isSameOrigin = (url) => new URL(url, window.location.href).origin === window.location.origin;

// Only a dropped connection or a server error can succeed on a second try.
const isRetryable = (error) => !error.response || error.response.status >= 500;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getWithRetries = async (url, config) => {
  for (let retry = 0; ; retry++) {
    try {
      return await get(url, config);
    } catch (error) {
      if (isCancel(error) || !isRetryable(error) || retry >= DOWNLOAD_RETRY_DELAYS.length) {
        throw error;
      }

      downloadTracker.track('Retry download part', `Retry ${retry + 1}`);

      await wait(DOWNLOAD_RETRY_DELAYS[retry]);
    }
  }
};

const parseTotalSize = (contentRange) => {
  const total = parseInt(contentRange?.split('/')[1], 10);

  return Number.isNaN(total) ? null : total;
};

const fetchFileInRanges = async (url, { params, onProgress, cancelToken }) => {
  const request = (range, etag) => getWithRetries(url, {
    cancelToken,
    headers: range ? { ...(etag ? { 'If-Range': etag } : {}), Range: range } : {},
    params,
    responseType: 'blob',
  });

  const partRange = (start) => `bytes=${start}-${start + DOWNLOAD_PART_SIZE - 1}`;

  const first = await request(isSameOrigin(url) ? partRange(0) : null);
  const total = first.status === 206 ? parseTotalSize(getHeader(first.headers, 'Content-Range')) : null;

  // A 200 holds the whole file: das without ranges, or another origin.
  if (total === null) {
    onProgress?.(first.data?.size, first.data?.size);

    return { data: first.data, headers: first.headers };
  }

  const etag = getHeader(first.headers, 'ETag');
  const parts = [first.data];
  let received = first.data.size;

  onProgress?.(received, total);

  while (received < total) {
    const response = await request(partRange(received), etag);

    // The file changed since the first part, so this is the whole new file.
    if (response.status !== 206) {
      onProgress?.(response.data?.size, response.data?.size);

      return { data: response.data, headers: response.headers };
    }

    if (!response.data.size) {
      throw new Error(`Empty part at byte ${received} of ${total}`);
    }

    parts.push(response.data);
    received += response.data.size;

    onProgress?.(received, total);
  }

  return { data: new Blob(parts), headers: first.headers };
};

export const downloadFileInRanges = async (url, { params = {}, filename = null, onProgress, cancelToken } = {}) => {
  let response;
  try {
    response = await fetchFileInRanges(url, { params, onProgress, cancelToken });
  } catch (error) {
    if (!isCancel(error)) {
      const t = i18next.getFixedT(null, 'utils', 'downloadFileFromUrl');

      downloadTracker.track(
        'Download failed',
        error.response?.status ? `Status ${error.response.status}` : 'Network error'
      );

      showToast({ message: t('errorMessage', { fileName: filename ?? '' }), toastConfig: { type: 'error' } });
    }

    throw error;
  }

  triggerBlobDownload(
    new Blob([response.data], { type: getHeader(response.headers, 'Content-Type') }),
    filename || getHeader(response.headers, 'x-das-download-filename')
  );
};

export const downloadFileFromUrl = async (
  url,
  { params = {}, filename = null, onProgress } = {},
  { token: cancelToken } = CancelToken.source()
) => downloadFileInRanges(url, { params, filename, onProgress, cancelToken });

export const downloadJsonAsFile = (data, filename) => {
  triggerBlobDownload(new Blob([JSON.stringify(data)], { type: 'application/json' }), filename);
};
