import { act, renderHook } from '../../test-utils';

import { downloadFileInRanges } from '../../utils/download';

import useFileDownload from './';

jest.mock('../../utils/download', () => ({
  ...jest.requireActual('../../utils/download'),
  downloadFileInRanges: jest.fn(),
}));

describe('hooks - useFileDownload', () => {
  let finishDownload;
  let reportProgress;

  beforeEach(() => {
    downloadFileInRanges.mockImplementation((url, options) => {
      reportProgress = options.onProgress;
      return new Promise((resolve, reject) => {
        finishDownload = { reject, resolve };
      });
    });
  });

  test('is not downloading before a download starts', () => {
    const { result } = renderHook(() => useFileDownload());

    expect(result.current.isDownloading).toBe(false);
    expect(result.current.downloadPercent).toBeNull();
  });

  test('passes the url and options to the download with a progress callback', () => {
    const { result } = renderHook(() => useFileDownload());

    act(() => {
      result.current.downloadFile('/files/clip.mp4', { filename: 'clip.mp4' });
    });

    expect(downloadFileInRanges).toHaveBeenCalledWith(
      '/files/clip.mp4',
      { filename: 'clip.mp4', onProgress: expect.any(Function) }
    );
  });

  test('formats the received share of the file as a whole percent', () => {
    const { result } = renderHook(() => useFileDownload());

    act(() => {
      result.current.downloadFile('/files/clip.mp4', {});
    });
    act(() => reportProgress(1, 3));

    expect(result.current.isDownloading).toBe(true);
    expect(result.current.downloadPercent).toBe('33%');
  });

  test('shows an exact share of the file as that whole percent', () => {
    const { result } = renderHook(() => useFileDownload());

    act(() => {
      result.current.downloadFile('/files/clip.mp4', {});
    });
    act(() => reportProgress(29, 100));

    expect(result.current.downloadPercent).toBe('29%');
  });

  test('ends the download state when the download fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useFileDownload());

    act(() => {
      result.current.downloadFile('/files/clip.mp4', {});
    });
    await act(async () => finishDownload.reject(new Error('Network Error')));

    expect(result.current.isDownloading).toBe(false);
    expect(console.warn).toHaveBeenCalled();
  });
});
