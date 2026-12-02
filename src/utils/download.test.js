import '../i18nForTests';
import axios, { CancelToken } from 'axios';

import { showToast } from './toast';

import { DOWNLOAD_PART_SIZE, downloadFileFromUrl, downloadFileInRanges, downloadJsonAsFile } from './download';

const mockTrack = jest.fn();

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  const mocked = { ...actual, get: jest.fn() };
  mocked.default = mocked;
  return mocked;
});
jest.mock('./analytics', () => ({
  ...jest.requireActual('./analytics'),
  trackEventFactory: () => ({ track: (...args) => mockTrack(...args) }),
}));
jest.mock('./toast', () => ({ showToast: jest.fn() }));

describe('utils - download', () => {
  let clickSpy;
  let createObjectURLSpy;

  beforeEach(() => {
    clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    createObjectURLSpy = jest.spyOn(window.URL, 'createObjectURL');
    createObjectURLSpy.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const clickedLink = () => clickSpy.mock.instances[0];

  const downloadedBlob = () => createObjectURLSpy.mock.calls[0][0];

  describe('downloadFileFromUrl', () => {
    test('requests the url as a blob, with the given params', async () => {
      axios.get.mockResolvedValue({ data: 'file contents', headers: {} });

      await downloadFileFromUrl('/some/url', { params: { since: '2026-01-01' } });

      expect(axios.get).toHaveBeenCalledWith('/some/url', expect.objectContaining({
        cancelToken: expect.anything(),
        params: { since: '2026-01-01' },
        responseType: 'blob',
      }));
    });

    test('triggers a download of the response as a file named after the given filename', async () => {
      axios.get.mockResolvedValue({ data: 'file contents', headers: { 'Content-Type': 'text/plain' } });

      await downloadFileFromUrl('/some/url', { filename: 'my-file.txt' });

      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(clickedLink()).toHaveAttribute('download', 'my-file.txt');
    });

    test('falls back to the x-das-download-filename response header when no filename is given', async () => {
      axios.get.mockResolvedValue({
        data: 'file contents',
        headers: { 'Content-Type': 'text/plain', 'x-das-download-filename': 'server-name.txt' },
      });

      await downloadFileFromUrl('/some/url', {});

      expect(clickedLink()).toHaveAttribute('download', 'server-name.txt');
    });

    test('downloads a blob built from the response body using its content type', async () => {
      axios.get.mockResolvedValue({ data: 'file contents', headers: { 'Content-Type': 'text/plain' } });

      await downloadFileFromUrl('/some/url', { filename: 'my-file.txt' });

      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(downloadedBlob().type).toBe('text/plain');
      await expect(downloadedBlob().text()).resolves.toBe('file contents');
    });

    test('sends one request without retries or an error message when it fails', async () => {
      axios.get.mockRejectedValue(Object.assign(new Error('Bad Gateway'), { response: { status: 502 } }));

      await expect(downloadFileFromUrl('/activity/events/export', {})).rejects.toThrow('Bad Gateway');

      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(axios.get.mock.calls[0][1].headers).toBeUndefined();
      expect(showToast).not.toHaveBeenCalled();
    });
  });

  describe('downloadFileInRanges', () => {
    const SIZE = DOWNLOAD_PART_SIZE * 2 + 10;

    const partResponse = (start, end, headers = { etag: '"v1"' }) => ({
      data: new Blob(['x'.repeat(end - start + 1)]),
      headers: { 'content-range': `bytes ${start}-${end}/${SIZE}`, 'content-type': 'video/mp4', ...headers },
      status: 206,
    });

    const networkError = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });

    const statusError = (status) => Object.assign(new Error(`Status ${status}`), { response: { status } });

    const rangeHeaderOfCall = (index) => axios.get.mock.calls[index][1].headers.Range;

    const runWithTimers = async (promise) => {
      const settled = promise.then(() => null, (error) => error);
      await jest.runAllTimersAsync();
      return settled;
    };

    const mockAllParts = () => axios.get
      .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
      .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE, DOWNLOAD_PART_SIZE * 2 - 1))
      .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE * 2, SIZE - 1));

    beforeEach(() => {
      jest.useFakeTimers();
      mockTrack.mockClear();
      showToast.mockClear();
      axios.get.mockReset();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('downloads the file in parts and joins them into one blob', async () => {
      mockAllParts();

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(3);
      expect(rangeHeaderOfCall(0)).toBe(`bytes=0-${DOWNLOAD_PART_SIZE - 1}`);
      expect(rangeHeaderOfCall(2)).toBe(`bytes=${DOWNLOAD_PART_SIZE * 2}-${DOWNLOAD_PART_SIZE * 3 - 1}`);
      expect(axios.get.mock.calls[1][1].headers['If-Range']).toBe('"v1"');
      expect(downloadedBlob().size).toBe(SIZE);
      expect(downloadedBlob().type).toBe('video/mp4');
      expect(clickedLink()).toHaveAttribute('download', 'clip.mp4');
    });

    test('reports the progress after each part', async () => {
      const onProgress = jest.fn();
      mockAllParts();

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4', onProgress });

      expect(onProgress.mock.calls).toEqual([
        [DOWNLOAD_PART_SIZE, SIZE],
        [DOWNLOAD_PART_SIZE * 2, SIZE],
        [SIZE, SIZE],
      ]);
    });

    test('guards later parts with Last-Modified when the file has no ETag', async () => {
      const lastModified = 'Wed, 02 Dec 2026 10:00:00 GMT';
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1, { 'last-modified': lastModified }))
        .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE, DOWNLOAD_PART_SIZE * 2 - 1))
        .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE * 2, SIZE - 1));

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get.mock.calls[1][1].headers['If-Range']).toBe(lastModified);
    });

    test('downloads the whole file in one request when the first part has no ETag or Last-Modified', async () => {
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1, {}))
        .mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(2);
      expect(axios.get.mock.calls[1][1].headers).toEqual({});
      await expect(downloadedBlob().text()).resolves.toBe('whole');
    });

    test('saves a 200 answer to the first request as the whole file', async () => {
      axios.get.mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(1);
      await expect(downloadedBlob().text()).resolves.toBe('whole');
    });

    test('reports the progress of a whole-file answer while it arrives', async () => {
      const onProgress = jest.fn();
      axios.get.mockImplementationOnce((url, config) => {
        config.onDownloadProgress({ loaded: DOWNLOAD_PART_SIZE * 2, total: SIZE });
        return Promise.resolve({ data: new Blob(['whole']), headers: {}, status: 200 });
      });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4', onProgress });

      expect(onProgress).toHaveBeenCalledWith(DOWNLOAD_PART_SIZE * 2, SIZE);
    });

    test('reports the arrival progress of a small file from another origin', async () => {
      const onProgress = jest.fn();
      axios.get.mockImplementationOnce((url, config) => {
        config.onDownloadProgress({ loaded: 10, total: 20 });
        return Promise.resolve({ data: new Blob(['whole']), headers: {}, status: 200 });
      });

      await downloadFileInRanges('https://api.example.com/files/note.txt', { filename: 'note.txt', onProgress });

      expect(onProgress).toHaveBeenCalledWith(10, 20);
    });

    test('downloads the whole file in one request when the first part has no readable range', async () => {
      axios.get
        .mockResolvedValueOnce({ ...partResponse(0, DOWNLOAD_PART_SIZE - 1), headers: {} })
        .mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get.mock.calls[1][1].headers).toEqual({});
      await expect(downloadedBlob().text()).resolves.toBe('whole');
    });

    test('ignores the arrival progress of a single part', async () => {
      const onProgress = jest.fn();
      axios.get.mockImplementationOnce((url, config) => {
        config.onDownloadProgress({ loaded: 10, total: DOWNLOAD_PART_SIZE });
        return Promise.resolve(partResponse(0, DOWNLOAD_PART_SIZE - 1));
      }).mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE, DOWNLOAD_PART_SIZE * 2 - 1))
        .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE * 2, SIZE - 1));

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4', onProgress });

      expect(onProgress).not.toHaveBeenCalledWith(10, DOWNLOAD_PART_SIZE);
    });

    test('downloads an empty file with one plain request after a 416 answer', async () => {
      axios.get
        .mockRejectedValueOnce(statusError(416))
        .mockResolvedValueOnce({ data: new Blob([]), headers: {}, status: 200 });

      await downloadFileInRanges('/files/empty.txt', { filename: 'empty.txt' });

      expect(axios.get.mock.calls[1][1].headers).toEqual({});
      expect(clickedLink()).toHaveAttribute('download', 'empty.txt');
    });

    test('saves the whole new file when the file changed after the first part', async () => {
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
        .mockResolvedValueOnce({ data: new Blob(['new version']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(2);
      await expect(downloadedBlob().text()).resolves.toBe('new version');
    });

    test('sends one request without a range to another origin', async () => {
      axios.get.mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('https://api.example.com/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(axios.get.mock.calls[0][1].headers).toEqual({});
    });

    test('requests a failed part again and continues from that part', async () => {
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
        .mockRejectedValueOnce(networkError())
        .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE, DOWNLOAD_PART_SIZE * 2 - 1))
        .mockResolvedValueOnce(partResponse(DOWNLOAD_PART_SIZE * 2, SIZE - 1));

      const error = await runWithTimers(downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' }));

      expect(error).toBeNull();
      expect(rangeHeaderOfCall(2)).toBe(`bytes=${DOWNLOAD_PART_SIZE}-${DOWNLOAD_PART_SIZE * 2 - 1}`);
      expect(mockTrack).toHaveBeenCalledWith('Retry download part', 'Retry 1');
      expect(downloadedBlob().size).toBe(SIZE);
      expect(showToast).not.toHaveBeenCalled();
    });

    test('shows an error and saves no file after three failed retries', async () => {
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
        .mockRejectedValue(networkError());

      const error = await runWithTimers(downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' }));

      expect(error).toBeInstanceOf(Error);
      expect(axios.get).toHaveBeenCalledTimes(5);
      expect(showToast).toHaveBeenCalledWith({
        message: 'Could not download clip.mp4. Check your connection and try again.',
        toastConfig: { type: 'error' },
      });
      expect(mockTrack).toHaveBeenCalledWith('Download failed', 'Network error');
      expect(clickSpy).not.toHaveBeenCalled();
    });

    test('downloads the whole file in one request when a part does not start where the last one ended', async () => {
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
        .mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get.mock.calls[2][1].headers).toEqual({});
      await expect(downloadedBlob().text()).resolves.toBe('whole');
    });

    test('downloads the whole file in one request when a part holds more bytes than its range', async () => {
      axios.get
        .mockResolvedValueOnce({ ...partResponse(0, DOWNLOAD_PART_SIZE - 1), data: new Blob(['decoded']) })
        .mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(2);
      expect(axios.get.mock.calls[1][1].headers).toEqual({});
      await expect(downloadedBlob().text()).resolves.toBe('whole');
      expect(showToast).not.toHaveBeenCalled();
    });

    test('fails instead of asking for the same part forever when a part has an empty range', async () => {
      axios.get
        .mockResolvedValueOnce(partResponse(0, DOWNLOAD_PART_SIZE - 1))
        .mockResolvedValueOnce({
          data: new Blob([]),
          headers: { 'content-range': `bytes ${DOWNLOAD_PART_SIZE}-${DOWNLOAD_PART_SIZE - 1}/${SIZE}` },
          status: 206,
        })
        .mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      await downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' });

      expect(axios.get).toHaveBeenCalledTimes(3);
      await expect(downloadedBlob().text()).resolves.toBe('whole');
    });

    test('retries a part after a timeout or a too-many-requests answer', async () => {
      axios.get
        .mockRejectedValueOnce(statusError(408))
        .mockRejectedValueOnce(statusError(429))
        .mockResolvedValueOnce({ data: new Blob(['whole']), headers: {}, status: 200 });

      const error = await runWithTimers(downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' }));

      expect(error).toBeNull();
      expect(axios.get).toHaveBeenCalledTimes(3);
      expect(showToast).not.toHaveBeenCalled();
    });

    test('fails at once without an error message when the file is refused or missing', async () => {
      axios.get.mockRejectedValue(statusError(404));

      const error = await runWithTimers(downloadFileInRanges('/files/clip.mp4', { filename: 'clip.mp4' }));

      expect(error).toBeInstanceOf(Error);
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(mockTrack).toHaveBeenCalledWith('Download failed', 'Status 404');
      expect(showToast).not.toHaveBeenCalled();
      expect(clickSpy).not.toHaveBeenCalled();
    });

    test('stops without an error message or a file when the download is cancelled', async () => {
      const cancelTokenSource = CancelToken.source();
      axios.get.mockImplementation((url, config) => Promise.reject(new axios.Cancel('cancelled', config)));
      cancelTokenSource.cancel();

      const error = await runWithTimers(
        downloadFileInRanges('/files/clip.mp4', { cancelToken: cancelTokenSource.token })
      );

      expect(axios.isCancel(error)).toBe(true);
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(showToast).not.toHaveBeenCalled();
      expect(clickSpy).not.toHaveBeenCalled();
    });
  });

  describe('downloadJsonAsFile', () => {
    test('triggers a download of the given data as a JSON file, without any network request', () => {
      downloadJsonAsFile({ type: 'FeatureCollection', features: [] }, 'track.geojson');

      expect(axios.get).not.toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(clickedLink()).toHaveAttribute('download', 'track.geojson');
    });

    test('downloads a JSON blob serialized from the given data', async () => {
      downloadJsonAsFile({ type: 'FeatureCollection', features: [] }, 'track.geojson');

      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(downloadedBlob().type).toBe('application/json');
      await expect(downloadedBlob().text())
        .resolves.toBe(JSON.stringify({ type: 'FeatureCollection', features: [] }));
    });
  });
});
