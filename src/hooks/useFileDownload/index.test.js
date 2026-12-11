import { act, renderHook } from '../../test-utils';

import { downloadFileWithResume } from '../../utils/download';

import useFileDownload, { DOWNLOAD_RESULTS } from './';

jest.mock('../../utils/download', () => ({
  ...jest.requireActual('../../utils/download'),
  downloadFileWithResume: jest.fn(),
}));

describe('hooks - useFileDownload', () => {
  let finishDownload;
  let reportProgress;
  let signal;

  beforeEach(() => {
    downloadFileWithResume.mockImplementation((url, options) => {
      reportProgress = options.onProgress;
      signal = options.signal;

      return new Promise((resolve, reject) => {
        finishDownload = { reject, resolve };
        options.signal.addEventListener('abort', () => reject(new Error('canceled')));
      });
    });
  });

  const startDownload = (result) => {
    let download;
    act(() => {
      download = result.current.downloadFile('/files/clip.mp4', { filename: 'clip.mp4' });
    });

    return download;
  };

  test('is not downloading before a download starts', () => {
    const { result } = renderHook(() => useFileDownload());

    expect(result.current.isDownloading).toBe(false);
    expect(result.current.downloadRatio).toBeNull();
  });

  test('passes the url and options to the download with a progress callback and an abort signal', () => {
    const { result } = renderHook(() => useFileDownload());

    startDownload(result);

    expect(downloadFileWithResume).toHaveBeenCalledWith('/files/clip.mp4', {
      filename: 'clip.mp4',
      onProgress: expect.any(Function),
      signal: expect.any(AbortSignal),
    });
  });

  test('reports an unknown share until the size of the file is known', () => {
    const { result } = renderHook(() => useFileDownload());

    startDownload(result);
    act(() => reportProgress(100, null));

    expect(result.current.isDownloading).toBe(true);
    expect(result.current.downloadRatio).toBeNull();
  });

  test('reports the received share of the file', () => {
    const { result } = renderHook(() => useFileDownload());

    startDownload(result);
    act(() => reportProgress(1, 4));

    expect(result.current.downloadRatio).toBe(0.25);
  });

  test('does not start a second download while one runs', () => {
    const { result } = renderHook(() => useFileDownload());

    startDownload(result);
    startDownload(result);

    expect(downloadFileWithResume).toHaveBeenCalledTimes(1);
  });

  test('resolves as succeeded and stops downloading when the download finishes', async () => {
    const { result } = renderHook(() => useFileDownload());

    const download = startDownload(result);
    await act(async () => finishDownload.resolve());

    await expect(download).resolves.toBe(DOWNLOAD_RESULTS.SUCCEEDED);
    expect(result.current.isDownloading).toBe(false);
  });

  test('resolves as failed and stops downloading when the download fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useFileDownload());

    const download = startDownload(result);
    await act(async () => finishDownload.reject(new Error('Network Error')));

    await expect(download).resolves.toBe(DOWNLOAD_RESULTS.FAILED);
    expect(result.current.isDownloading).toBe(false);
  });

  test('resolves as canceled when the download is canceled', async () => {
    const { result } = renderHook(() => useFileDownload());

    const download = startDownload(result);
    await act(async () => result.current.cancelDownload());

    await expect(download).resolves.toBe(DOWNLOAD_RESULTS.CANCELED);
    expect(result.current.isDownloading).toBe(false);
  });

  test('cancels the running download when the component unmounts', () => {
    const { result, unmount } = renderHook(() => useFileDownload());

    startDownload(result);
    unmount();

    expect(signal.aborted).toBe(true);
  });
});
