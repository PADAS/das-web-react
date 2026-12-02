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

const getHeader = (headers, name) => headers?.[name] ?? headers?.[name.toLowerCase()];

// das hides Content-Range from other origins, so those get one plain GET.
const isSameOrigin = (url) => new URL(url, window.location.href).origin === window.location.origin;

const RETRYABLE_CLIENT_STATUSES = new Set([408, 429]);

const isClientError = (error) => error.response?.status >= 400
  && error.response.status < 500
  && !RETRYABLE_CLIENT_STATUSES.has(error.response.status);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getWithRetries = async (url, config) => {
  for (let retry = 0; ; retry++) {
    try {
      return await get(url, config);
    } catch (error) {
      if (isCancel(error) || isClientError(error) || retry >= DOWNLOAD_RETRY_DELAYS.length) {
        throw error;
      }

      downloadTracker.track('Retry download part', `Retry ${retry + 1}`);

      await wait(DOWNLOAD_RETRY_DELAYS[retry]);
    }
  }
};

const parseContentRange = (contentRange) => {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange ?? '');

  return match ? { end: Number(match[2]), start: Number(match[1]), total: Number(match[3]) } : null;
};

const partHeaders = (start, validator) => ({
  ...(validator ? { 'If-Range': validator } : {}),
  Range: `bytes=${start}-${start + DOWNLOAD_PART_SIZE - 1}`,
});

// An encoded or misplaced part would splice a corrupt file.
const doesPartFit = (response, range, received, total) => range?.start === received
  && range.end >= range.start
  && range.total === total
  && response.data.size === range.end - range.start + 1;

const fetchFileInRanges = async (url, { cancelToken, onProgress, params }) => {
  const request = (headers) => getWithRetries(url, {
    cancelToken,
    headers,
    // A part never exceeds the part size, so a larger total is the whole file.
    onDownloadProgress: (event) => (!headers.Range || event.total > DOWNLOAD_PART_SIZE)
      && onProgress?.(event.loaded, event.total),
    params,
    responseType: 'blob',
  });

  const requestFirstPart = async () => {
    try {
      return await request(isSameOrigin(url) ? partHeaders(0) : {});
    } catch (error) {
      // An empty file has no first byte to request.
      if (error.response?.status === 416) {
        return request({});
      }
      throw error;
    }
  };

  const first = await requestFirstPart();
  const firstRange = parseContentRange(getHeader(first.headers, 'Content-Range'));

  // A part without a readable range cannot be joined to the next one.
  if (first.status === 206 && !firstRange) {
    return request({});
  }

  // A 200 holds the whole file: das without ranges, or another origin.
  if (first.status !== 206) {
    onProgress?.(first.data?.size, first.data?.size);

    return first;
  }

  const total = firstRange.total;
  const requestWholeFile = () => request({});

  if (!doesPartFit(first, firstRange, 0, total)) {
    return requestWholeFile();
  }

  const validator = getHeader(first.headers, 'ETag') ?? getHeader(first.headers, 'Last-Modified');
  let received = firstRange.end + 1;

  // Without a validator, a file replaced between parts would be spliced.
  if (!validator && received < total) {
    return requestWholeFile();
  }

  const parts = [first.data];

  onProgress?.(received, total);

  while (received < total) {
    const response = await request(partHeaders(received, validator));

    // The file changed since the first part, so this is the whole new file.
    if (response.status !== 206) {
      onProgress?.(response.data?.size, response.data?.size);

      return response;
    }

    const range = parseContentRange(getHeader(response.headers, 'Content-Range'));
    if (!doesPartFit(response, range, received, total)) {
      return requestWholeFile();
    }

    parts.push(response.data);
    received = range.end + 1;

    onProgress?.(received, total);
  }

  return { data: new Blob(parts), headers: first.headers };
};

const saveResponse = (response, filename) => triggerBlobDownload(
  new Blob([response.data], { type: getHeader(response.headers, 'Content-Type') }),
  filename || getHeader(response.headers, 'x-das-download-filename')
);

export const downloadFileInRanges = async (url, { cancelToken, filename = null, onProgress, params = {} } = {}) => {
  let response;
  try {
    response = await fetchFileInRanges(url, { cancelToken, onProgress, params });
  } catch (error) {
    if (!isCancel(error)) {
      downloadTracker.track(
        'Download failed',
        error.response?.status ? `Status ${error.response.status}` : 'Network error'
      );
    }

    // No retry fixes a refused or missing file, so skip the connection advice.
    if (!isCancel(error) && !isClientError(error)) {
      const t = i18next.getFixedT(null, 'utils', 'downloadFileInRanges');

      showToast({ message: t('errorMessage', { fileName: filename ?? '' }), toastConfig: { type: 'error' } });
    }

    throw error;
  }

  saveResponse(response, filename);
};

export const downloadFileFromUrl = async (
  url,
  { params = {}, filename = null } = {},
  { token: cancelToken } = CancelToken.source()
) => saveResponse(await get(url, { cancelToken, params, responseType: 'blob' }), filename);

export const downloadJsonAsFile = (data, filename) => {
  triggerBlobDownload(new Blob([JSON.stringify(data)], { type: 'application/json' }), filename);
};
