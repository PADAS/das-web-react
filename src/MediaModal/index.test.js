import { Provider } from 'react-redux';
import { fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { downloadFileWithResume } from '../utils/download';
import { fetchFileAsObjectUrlFromUrl } from '../utils/file';
import { mockStore } from '../__test-helpers/MockStore';
import { removeModal } from '../ducks/modals';
import { render, screen } from '../test-utils';

import MediaModal from '.';

jest.mock('../utils/download', () => ({
  ...jest.requireActual('../utils/download'),
  downloadFileWithResume: jest.fn(),
}));

jest.mock('../utils/file', () => ({
  ...jest.requireActual('../utils/file'),
  fetchFileAsObjectUrlFromUrl: jest.fn(),
}));

describe('MediaModal', () => {
  let store;
  beforeEach(() => {
    downloadFileWithResume.mockImplementation(() => {});
    fetchFileAsObjectUrlFromUrl.mockResolvedValue('blob:fake-object-url');

    store = mockStore({});
  });

  const renderModal = (props) => render(
    <Provider store={store}>
      <MediaModal id="modal-1" title="attachment.mp4" tracker={{ track: jest.fn() }} {...props} />
    </Provider>
  );

  test('renders an image by default', () => {
    renderModal({ src: 'data:image/png;base64,test' });

    expect(screen.getByAltText('attachment.mp4')).toHaveAttribute('src', 'data:image/png;base64,test');
  });

  test('does not fetch the media file when a src is provided', () => {
    renderModal({ mediaType: 'video', src: 'blob:already-fetched' });

    expect(fetchFileAsObjectUrlFromUrl).not.toHaveBeenCalled();
    expect(document.querySelector('video')).toHaveAttribute('src', 'blob:already-fetched');
  });

  test('fetches the media file itself and plays it when no src is provided', async () => {
    renderModal({ mediaType: 'video', src: null, url: 'https://example.com/clip.mp4' });

    const video = await screen.findByLabelText('attachment.mp4');

    expect(fetchFileAsObjectUrlFromUrl).toHaveBeenCalledWith('https://example.com/clip.mp4', { signal: expect.any(AbortSignal) });
    expect(video.tagName).toBe('VIDEO');
    expect(video).toHaveAttribute('src', 'blob:fake-object-url');
    expect(video).toHaveAttribute('controls');
  });

  test('shows an error message if the video fails to load', () => {
    renderModal({ mediaType: 'video', src: 'blob:already-fetched' });

    fireEvent.error(document.querySelector('video'));

    expect(screen.getByText('Error loading file.')).toBeInTheDocument();
  });

  test('shows an error message when its own media fetch fails', async () => {
    fetchFileAsObjectUrlFromUrl.mockRejectedValue(new Error('network error'));

    renderModal({ mediaType: 'video', src: null, url: 'https://example.com/clip.mp4' });

    expect(await screen.findByText('Error loading file.')).toBeInTheDocument();
    expect(document.querySelector('video')).not.toBeInTheDocument();
  });

  test('downloads the file from its url when the media was not fetched', async () => {
    renderModal({ mediaType: 'video', src: 'blob:already-fetched', url: 'https://example.com/original/clip.mp4' });

    await userEvent.click(screen.getByRole('button', { name: 'Download attachment.mp4' }));

    expect(downloadFileWithResume).toHaveBeenCalledWith(
      'https://example.com/original/clip.mp4',
      { filename: 'attachment.mp4', onProgress: expect.any(Function), signal: expect.any(AbortSignal) }
    );
  });

  test('saves the video it already fetched without downloading it again', async () => {
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderModal({ mediaType: 'video', src: null, url: 'https://example.com/clip.mp4' });

    await screen.findByLabelText('attachment.mp4');
    await userEvent.click(screen.getByRole('button', { name: 'Download attachment.mp4' }));

    expect(downloadFileWithResume).not.toHaveBeenCalled();
    expect(clickSpy.mock.instances[0]).toHaveAttribute('href', 'blob:fake-object-url');
    expect(clickSpy.mock.instances[0]).toHaveAttribute('download', 'attachment.mp4');

    clickSpy.mockRestore();
  });

  test('starts the download from the keyboard', async () => {
    renderModal({ mediaType: 'video', src: 'blob:already-fetched', url: 'https://example.com/clip.mp4' });

    screen.getByRole('button', { name: 'Download attachment.mp4' }).focus();
    await userEvent.keyboard('{Enter}');

    expect(downloadFileWithResume).toHaveBeenCalledTimes(1);
  });

  test('cancels a running download when the viewer closes', async () => {
    let signal;
    downloadFileWithResume.mockImplementation((url, options) => {
      signal = options.signal;

      return new Promise(() => {});
    });
    const { unmount } = renderModal({ mediaType: 'video', src: 'blob:already-fetched', url: 'https://example.com/clip.mp4' });

    await userEvent.click(screen.getByRole('button', { name: 'Download attachment.mp4' }));
    unmount();

    expect(signal.aborted).toBe(true);
  });

  test('closes from the keyboard with its close button', async () => {
    renderModal({ src: 'data:image/png;base64,test' });

    screen.getByRole('button', { name: 'Close' }).focus();
    await userEvent.keyboard('{Enter}');

    expect(store.getActions()).toContainEqual(removeModal('modal-1'));
  });
});
