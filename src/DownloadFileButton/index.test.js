import userEvent from '@testing-library/user-event';

import { act, render, screen } from '../test-utils';
import { downloadFileWithResume } from '../utils/download';

import DownloadFileButton from './';

jest.mock('../utils/download', () => ({
  ...jest.requireActual('../utils/download'),
  downloadFileWithResume: jest.fn(),
}));

describe('DownloadFileButton', () => {
  let finishDownload;
  let reportProgress;

  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    downloadFileWithResume.mockImplementation((url, options) => {
      reportProgress = options.onProgress;

      return new Promise((resolve, reject) => {
        finishDownload = { reject, resolve };
        options.signal.addEventListener('abort', () => reject(new Error('canceled')));
      });
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const renderDownloadFileButton = (props = {}) => render(
    <DownloadFileButton fileName="clip.mp4" url="/files/clip.mp4" {...props} />
  );

  const clickDownload = () => userEvent.click(screen.getByRole('button', { name: 'Download clip.mp4' }));

  test('shows a download button named after the file', () => {
    renderDownloadFileButton();

    expect(screen.getByRole('button', { name: 'Download clip.mp4' })).toHaveAttribute('title', 'Download clip.mp4');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  test('downloads the file from its url and reports the download', async () => {
    const onDownload = jest.fn();
    renderDownloadFileButton({ onDownload });

    await clickDownload();

    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(downloadFileWithResume).toHaveBeenCalledWith('/files/clip.mp4', {
      filename: 'clip.mp4',
      onProgress: expect.any(Function),
      signal: expect.any(AbortSignal),
    });
  });

  test('shows the download progress beside the button and keeps its name while the size is unknown', async () => {
    renderDownloadFileButton();

    await clickDownload();

    const progressBar = screen.getByRole('progressbar', { name: 'Download progress for clip.mp4' });
    expect(progressBar).not.toHaveAttribute('aria-valuenow');

    act(() => reportProgress(30, 120));

    expect(progressBar).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByRole('button', { name: 'Cancel download of clip.mp4' })).toBeInTheDocument();
  });

  test('announces when the download starts and when it succeeds', async () => {
    renderDownloadFileButton();

    await clickDownload();

    expect(screen.getByRole('status')).toHaveTextContent('Downloading clip.mp4');

    await act(async () => finishDownload.resolve());

    expect(screen.getByRole('status')).toHaveTextContent('clip.mp4 downloaded');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  test('announces when the download fails', async () => {
    renderDownloadFileButton();

    await clickDownload();
    await act(async () => finishDownload.reject(new Error('Network Error')));

    expect(screen.getByRole('status')).toHaveTextContent('clip.mp4 couldn\'t be downloaded');
  });

  test('cancels the download when the user clicks the button again', async () => {
    renderDownloadFileButton();

    await clickDownload();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel download of clip.mp4' }));

    expect(screen.getByRole('status')).toHaveTextContent('Download of clip.mp4 canceled');
    expect(screen.getByRole('button', { name: 'Download clip.mp4' })).toBeInTheDocument();
    expect(downloadFileWithResume).toHaveBeenCalledTimes(1);
  });

  test('saves a file it already holds without downloading it', async () => {
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderDownloadFileButton({ objectUrl: 'blob:clip' });

    await clickDownload();

    expect(downloadFileWithResume).not.toHaveBeenCalled();
    expect(clickSpy.mock.instances[0]).toHaveAttribute('href', 'blob:clip');
  });

  test('disables the button when asked to', () => {
    renderDownloadFileButton({ disabled: true });

    expect(screen.getByRole('button', { name: 'Download clip.mp4' })).toBeDisabled();
  });
});
