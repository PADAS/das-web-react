import '../i18nForTests';
import { http, HttpResponse } from 'msw/http';
import { isCancel } from 'axios';
import { setupServer } from 'msw/node';

import { showToast } from './toast';

import {
  DOWNLOAD_RETRY_DELAYS,
  DOWNLOAD_STALL_TIMEOUT,
  downloadFileFromUrl,
  downloadFileWithResume,
  downloadJsonAsFile,
  OBJECT_URL_REVOKE_DELAY,
  saveObjectUrlAsFile,
} from './download';

const mockTrack = jest.fn();

jest.mock('./analytics', () => ({
  ...jest.requireActual('./analytics'),
  trackEventFactory: () => ({ track: (...args) => mockTrack(...args) }),
}));
jest.mock('./toast', () => ({ showToast: jest.fn() }));

const FILE_URL = `${window.location.origin}/files/clip.mp4`;
const OTHER_ORIGIN_FILE_URL = 'https://api.example.com/files/clip.mp4';
const FILE_CONTENTS = 'abcdefghij';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const encode = (text) => new TextEncoder().encode(text);

const streamThatDrops = (text) => {
  let hasSentText = false;

  return new ReadableStream({
    pull: (controller) => {
      if (hasSentText) {
        setTimeout(() => controller.error(new TypeError('network error')), 10);
      } else {
        hasSentText = true;
        controller.enqueue(encode(text));
      }
    },
  });
};

const streamThatStalls = (text) => new ReadableStream({
  start: (controller) => controller.enqueue(encode(text)),
});

const streamOf = (text) => new ReadableStream({
  start: (controller) => {
    controller.enqueue(encode(text));
    controller.close();
  },
});

const wholeFileResponse = (body = FILE_CONTENTS, headers = {}) => new HttpResponse(body, {
  headers: { 'Content-Length': `${FILE_CONTENTS.length}`, 'Content-Type': 'video/mp4', ETag: '"v1"', ...headers },
  status: 200,
});

const partResponse = (start, text = FILE_CONTENTS.slice(start)) => new HttpResponse(text, {
  headers: {
    'Content-Range': `bytes ${start}-${start + text.length - 1}/${FILE_CONTENTS.length}`,
    'Content-Type': 'video/mp4',
    ETag: '"v1"',
  },
  status: 206,
});

const serveResponses = (url, responses) => {
  const requests = [];

  server.use(http.get(url, ({ request }) => {
    requests.push(request);

    return responses[requests.length - 1]();
  }));

  return requests;
};

describe('utils - download', () => {
  let clickSpy;
  let createObjectURLSpy;
  let revokeObjectURLSpy;

  beforeEach(() => {
    clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    createObjectURLSpy = jest.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:file');
    revokeObjectURLSpy = jest.spyOn(window.URL, 'revokeObjectURL').mockImplementation(() => {});
    mockTrack.mockClear();
    showToast.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const clickedLink = () => clickSpy.mock.instances[0];

  const downloadedBlob = () => createObjectURLSpy.mock.calls[0][0];

  describe('downloadFileFromUrl', () => {
    test('downloads the response as a file named after the given filename', async () => {
      serveResponses(FILE_URL, [() => wholeFileResponse()]);

      await downloadFileFromUrl(FILE_URL, { filename: 'clip.mp4' });

      expect(clickedLink()).toHaveAttribute('download', 'clip.mp4');
      expect(downloadedBlob().type).toBe('video/mp4');
    });

    test('sends the given params', async () => {
      const requests = serveResponses(FILE_URL, [() => wholeFileResponse()]);

      await downloadFileFromUrl(FILE_URL, { params: { since: '2026-01-01' } });

      expect(new URL(requests[0].url).searchParams.get('since')).toBe('2026-01-01');
    });

    test('falls back to the x-das-download-filename response header when no filename is given', async () => {
      serveResponses(FILE_URL, [() => wholeFileResponse(FILE_CONTENTS, { 'x-das-download-filename': 'server.mp4' })]);

      await downloadFileFromUrl(FILE_URL);

      expect(clickedLink()).toHaveAttribute('download', 'server.mp4');
    });

    test('sends one request without retries or an error message when it fails', async () => {
      const requests = serveResponses(FILE_URL, [() => new HttpResponse(null, { status: 502 })]);

      await expect(downloadFileFromUrl(FILE_URL)).rejects.toThrow();

      expect(requests).toHaveLength(1);
      expect(showToast).not.toHaveBeenCalled();
    });
  });

  describe('downloadJsonAsFile', () => {
    test('downloads the data as a JSON file and revokes its object URL after a delay', async () => {
      jest.useFakeTimers();

      downloadJsonAsFile({ a: 1 }, 'data.json');

      expect(clickedLink()).toHaveAttribute('download', 'data.json');
      expect(clickedLink().isConnected).toBe(false);
      expect(revokeObjectURLSpy).not.toHaveBeenCalled();

      jest.advanceTimersByTime(OBJECT_URL_REVOKE_DELAY);

      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:file');

      jest.useRealTimers();
    });
  });

  describe('saveObjectUrlAsFile', () => {
    test('saves the object URL without a request or revoking it', () => {
      saveObjectUrlAsFile('blob:video', 'clip.mp4');

      expect(clickedLink()).toHaveAttribute('href', 'blob:video');
      expect(clickedLink()).toHaveAttribute('download', 'clip.mp4');
      expect(createObjectURLSpy).not.toHaveBeenCalled();
      expect(revokeObjectURLSpy).not.toHaveBeenCalled();
    });
  });

  describe('downloadFileWithResume', () => {
    const runWithTimers = async (promise) => {
      const settled = promise.then(() => null, (error) => error);

      await jest.runAllTimersAsync();

      return settled;
    };

    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('downloads the file in one request and reports progress against its size', async () => {
      const onProgress = jest.fn();
      const requests = serveResponses(FILE_URL, [() => wholeFileResponse()]);

      await runWithTimers(downloadFileWithResume(FILE_URL, { filename: 'clip.mp4', onProgress }));

      expect(requests).toHaveLength(1);
      expect(requests[0].headers.get('Range')).toBeNull();
      expect(onProgress).toHaveBeenLastCalledWith(FILE_CONTENTS.length, FILE_CONTENTS.length);
      expect(clickedLink()).toHaveAttribute('download', 'clip.mp4');
      expect(downloadedBlob().type).toBe('video/mp4');
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('reports an unknown size when the response has no Content-Length', async () => {
      const onProgress = jest.fn();
      serveResponses(FILE_URL, [() => new HttpResponse(streamOf(FILE_CONTENTS), { headers: { ETag: '"v1"' } })]);

      await runWithTimers(downloadFileWithResume(FILE_URL, { onProgress }));

      expect(onProgress).toHaveBeenLastCalledWith(FILE_CONTENTS.length, null);
    });

    test('resumes from the byte after the last one received when the connection drops', async () => {
      const onProgress = jest.fn();
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd')),
        () => partResponse(4),
      ]);

      const error = await runWithTimers(downloadFileWithResume(FILE_URL, { filename: 'clip.mp4', onProgress }));

      expect(error).toBeNull();
      expect(requests).toHaveLength(2);
      expect(requests[1].headers.get('Range')).toBe('bytes=4-');
      expect(requests[1].headers.get('If-Range')).toBe('"v1"');
      expect(onProgress).toHaveBeenCalledWith(4, FILE_CONTENTS.length);
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('resumes when the body ends before the whole file arrives', async () => {
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamOf('abcd')),
        () => partResponse(4),
      ]);

      await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(requests[1].headers.get('Range')).toBe('bytes=4-');
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('starts over with the whole new file when the file changed since the drop', async () => {
      serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd')),
        () => wholeFileResponse('0123456789', { ETag: '"v2"' }),
      ]);

      await runWithTimers(downloadFileWithResume(FILE_URL));

      await expect(downloadedBlob().text()).resolves.toBe('0123456789');
    });

    test('starts over without a range when the resumed part does not start at the next byte', async () => {
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd')),
        () => partResponse(2),
        () => wholeFileResponse(),
      ]);

      await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(requests).toHaveLength(3);
      expect(requests[2].headers.get('Range')).toBeNull();
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('starts over without a range when the file has no ETag or Last-Modified', async () => {
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd'), { ETag: '' }),
        () => wholeFileResponse(),
      ]);

      await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(requests[1].headers.get('Range')).toBeNull();
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('resumes with Last-Modified when the file has no ETag', async () => {
      const lastModified = 'Wed, 02 Dec 2026 10:00:00 GMT';
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd'), { ETag: '', 'Last-Modified': lastModified }),
        () => partResponse(4),
      ]);

      await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(requests[1].headers.get('If-Range')).toBe(lastModified);
    });

    test('starts over without a range when the file comes from another origin', async () => {
      const requests = serveResponses(OTHER_ORIGIN_FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd')),
        () => wholeFileResponse(),
      ]);

      await runWithTimers(downloadFileWithResume(OTHER_ORIGIN_FILE_URL));

      expect(requests[1].headers.get('Range')).toBeNull();
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('waits longer between each retry', async () => {
      serveResponses(FILE_URL, [
        () => HttpResponse.error(),
        () => HttpResponse.error(),
        () => HttpResponse.error(),
        () => wholeFileResponse(),
      ]);

      const download = downloadFileWithResume(FILE_URL);

      await jest.advanceTimersByTimeAsync(DOWNLOAD_RETRY_DELAYS[0] + DOWNLOAD_RETRY_DELAYS[1] - 1);

      expect(mockTrack).toHaveBeenCalledTimes(2);

      await jest.advanceTimersByTimeAsync(DOWNLOAD_RETRY_DELAYS[2] + 1);
      await download;

      expect(mockTrack).toHaveBeenCalledTimes(3);
      expect(mockTrack).toHaveBeenLastCalledWith('Retry download', 'Retry 3');
      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    test('keeps retrying while each attempt receives more of the file', async () => {
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('ab')),
        () => new HttpResponse(streamThatDrops('cd'), {
          headers: { 'Content-Range': 'bytes 2-9/10', ETag: '"v1"' },
          status: 206,
        }),
        () => new HttpResponse(streamThatDrops('ef'), {
          headers: { 'Content-Range': 'bytes 4-9/10', ETag: '"v1"' },
          status: 206,
        }),
        () => new HttpResponse(streamThatDrops('gh'), {
          headers: { 'Content-Range': 'bytes 6-9/10', ETag: '"v1"' },
          status: 206,
        }),
        () => partResponse(8),
      ]);

      const error = await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(error).toBeNull();
      expect(requests).toHaveLength(5);
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('shows the connection error message after three failed retries', async () => {
      const requests = serveResponses(FILE_URL, Array(4).fill(() => HttpResponse.error()));

      const error = await runWithTimers(downloadFileWithResume(FILE_URL, { filename: 'clip.mp4' }));

      expect(error).not.toBeNull();
      expect(requests).toHaveLength(4);
      expect(clickSpy).not.toHaveBeenCalled();
      expect(mockTrack).toHaveBeenLastCalledWith('Download failed', 'Network error');
      expect(showToast).toHaveBeenCalledWith({
        message: 'Could not download clip.mp4. Check your connection and try again.',
        toastConfig: { type: 'error' },
      });
    });

    test('shows the server error message after three failed retries of a server error', async () => {
      serveResponses(FILE_URL, Array(4).fill(() => new HttpResponse(null, { status: 503 })));

      await runWithTimers(downloadFileWithResume(FILE_URL, { filename: 'clip.mp4' }));

      expect(mockTrack).toHaveBeenLastCalledWith('Download failed', 'Status 503');
      expect(showToast).toHaveBeenCalledWith({
        message: 'Could not download clip.mp4. Try again later.',
        toastConfig: { type: 'error' },
      });
    });

    test('fails at once without an error message when the server refuses the file or cannot find it', async () => {
      const requests = serveResponses(FILE_URL, [() => new HttpResponse(null, { status: 404 })]);

      const error = await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(error.response.status).toBe(404);
      expect(requests).toHaveLength(1);
      expect(showToast).not.toHaveBeenCalled();
    });

    test('retries a request the server rejects for too many requests', async () => {
      const requests = serveResponses(FILE_URL, [
        () => new HttpResponse(null, { status: 429 }),
        () => wholeFileResponse(),
      ]);

      await runWithTimers(downloadFileWithResume(FILE_URL));

      expect(requests).toHaveLength(2);
      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    test('waits for the browser to be online before it retries', async () => {
      const onLineSpy = jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatDrops('abcd')),
        () => partResponse(4),
      ]);

      const download = downloadFileWithResume(FILE_URL);

      await jest.advanceTimersByTimeAsync(60000);

      expect(requests).toHaveLength(1);

      onLineSpy.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
      await jest.advanceTimersByTimeAsync(DOWNLOAD_RETRY_DELAYS[0]);
      await download;

      expect(requests).toHaveLength(2);
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('resumes a request that receives no data for the stall timeout', async () => {
      const requests = serveResponses(FILE_URL, [
        () => wholeFileResponse(streamThatStalls('abcd')),
        () => partResponse(4),
      ]);

      const download = downloadFileWithResume(FILE_URL);

      await jest.advanceTimersByTimeAsync(DOWNLOAD_STALL_TIMEOUT - 1);

      expect(requests).toHaveLength(1);

      await jest.advanceTimersByTimeAsync(1 + DOWNLOAD_RETRY_DELAYS[0]);
      await download;

      expect(requests[1].headers.get('Range')).toBe('bytes=4-');
      await expect(downloadedBlob().text()).resolves.toBe(FILE_CONTENTS);
    });

    test('stops without an error message when the download is canceled', async () => {
      serveResponses(FILE_URL, [() => wholeFileResponse(streamThatStalls('abcd'))]);
      const abortController = new AbortController();

      const download = downloadFileWithResume(FILE_URL, { signal: abortController.signal });
      await jest.advanceTimersByTimeAsync(10);
      abortController.abort();
      const error = await runWithTimers(download);

      expect(isCancel(error)).toBe(true);
      expect(clickSpy).not.toHaveBeenCalled();
      expect(showToast).not.toHaveBeenCalled();
      expect(mockTrack).not.toHaveBeenCalledWith('Download failed', expect.anything());
    });

    test('stops waiting to retry when the download is canceled', async () => {
      const requests = serveResponses(FILE_URL, [() => HttpResponse.error()]);
      const abortController = new AbortController();

      const download = downloadFileWithResume(FILE_URL, { signal: abortController.signal });
      await jest.advanceTimersByTimeAsync(10);
      abortController.abort();
      const error = await runWithTimers(download);

      expect(isCancel(error)).toBe(true);
      expect(requests).toHaveLength(1);
    });
  });
});
