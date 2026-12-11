import { act } from 'react';

import { renderHook, waitFor } from '../test-utils';

import { fetchFileAsObjectUrlFromUrl } from '../utils/file';

import useMediaObjectUrl from './useMediaObjectUrl';

const mockTrack = jest.fn();
jest.mock('../utils/analytics', () => ({
  ...jest.requireActual('../utils/analytics'),
  trackEventFactory: () => ({ track: (...args) => mockTrack(...args) }),
}));

jest.mock('../utils/file', () => ({
  ...jest.requireActual('../utils/file'),
  fetchFileAsObjectUrlFromUrl: jest.fn(),
}));

describe('useMediaObjectUrl', () => {
  let revokeObjectURLSpy;
  beforeEach(() => {
    fetchFileAsObjectUrlFromUrl.mockResolvedValue('blob:clip');

    revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL');
  });

  test('does not fetch anything without a url', () => {
    const { result } = renderHook(() => useMediaObjectUrl(null));

    expect(fetchFileAsObjectUrlFromUrl).not.toHaveBeenCalled();
    expect(result.current).toEqual({ error: false, objectUrl: null, onMediaError: expect.any(Function) });
  });

  test('fetches the url and returns the resulting object url', async () => {
    const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

    expect(fetchFileAsObjectUrlFromUrl)
      .toHaveBeenCalledWith('https://example.com/clip.mp4', { signal: expect.any(AbortSignal) });
    expect(result.current.error).toBe(false);
  });

  test('reports an error when the fetch fails', async () => {
    fetchFileAsObjectUrlFromUrl.mockRejectedValue(new Error('network error'));

    const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

    await waitFor(() => expect(result.current.error).toBe(true));

    expect(result.current.objectUrl).toBeNull();
  });

  test('revokes the object url on unmount', async () => {
    const { result, unmount } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

    unmount();

    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:clip');
  });

  test('revokes the previous object url and refetches when the url changes', async () => {
    const { rerender, result } = renderHook(({ url }) => useMediaObjectUrl(url), {
      initialProps: { url: 'https://example.com/clip.mp4' },
    });

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

    fetchFileAsObjectUrlFromUrl.mockResolvedValue('blob:interview');
    rerender({ url: 'https://example.com/interview.m4a' });

    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:clip');

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:interview'));
  });

  test('revokes a fetch that resolves after the url has already changed', async () => {
    let resolveSlowFetch;
    fetchFileAsObjectUrlFromUrl.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSlowFetch = resolve; })
    );

    const { rerender, result } = renderHook(({ url }) => useMediaObjectUrl(url), {
      initialProps: { url: 'https://example.com/slow.mp4' },
    });

    fetchFileAsObjectUrlFromUrl.mockResolvedValue('blob:fast');
    rerender({ url: 'https://example.com/fast.mp4' });

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:fast'));

    resolveSlowFetch('blob:slow');

    await waitFor(() => expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:slow'));

    expect(result.current.objectUrl).toBe('blob:fast');
  });

  test('aborts the in-flight download on unmount', () => {
    fetchFileAsObjectUrlFromUrl.mockImplementation(() => new Promise(() => {}));

    const { unmount } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));
    const signal = fetchFileAsObjectUrlFromUrl.mock.calls[0][1].signal;

    unmount();

    expect(signal.aborted).toBe(true);
  });

  test('tracks playback from a downloaded file when no service worker controls the page', async () => {
    const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

    expect(mockTrack).toHaveBeenCalledWith('Play media from a downloaded file', 'No service worker');
  });

  test('reports that it did not handle a media error of a downloaded file', async () => {
    const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

    await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

    expect(result.current.onMediaError()).toBe(false);
  });

  describe('with a service worker controlling the page', () => {
    beforeEach(() => {
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: {} } });
    });

    afterEach(() => {
      delete navigator.serviceWorker;
    });

    test('returns the attachment url without downloading it', () => {
      const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

      expect(result.current).toEqual(
        { error: false, objectUrl: 'https://example.com/clip.mp4', onMediaError: expect.any(Function) }
      );
      expect(fetchFileAsObjectUrlFromUrl).not.toHaveBeenCalled();
      expect(mockTrack).not.toHaveBeenCalled();
    });

    test('downloads the file once the streamed media fails to play', async () => {
      const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

      let isHandled;
      act(() => {
        isHandled = result.current.onMediaError();
      });

      await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

      expect(isHandled).toBe(true);
      expect(fetchFileAsObjectUrlFromUrl).toHaveBeenCalledTimes(1);
      expect(mockTrack).toHaveBeenCalledTimes(1);
      expect(mockTrack).toHaveBeenCalledWith('Play media from a downloaded file', 'Media error');
    });

    test('reports that it did not handle a media error after the switch to the downloaded file', async () => {
      const { result } = renderHook(() => useMediaObjectUrl('https://example.com/clip.mp4'));

      act(() => {
        result.current.onMediaError();
      });

      await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

      expect(result.current.onMediaError()).toBe(false);
    });

    test('downloads a url that is not streamable', async () => {
      const { result } = renderHook(() => useMediaObjectUrl('https://example.com/photo.jpg', { isStreamable: false }));

      await waitFor(() => expect(result.current.objectUrl).toBe('blob:clip'));

      expect(result.current.onMediaError()).toBe(false);
      expect(mockTrack).not.toHaveBeenCalled();
    });

    test('streams a new url after the previous one failed', () => {
      const { rerender, result } = renderHook(({ url }) => useMediaObjectUrl(url), {
        initialProps: { url: 'https://example.com/clip.mp4' },
      });

      act(() => {
        result.current.onMediaError();
      });
      rerender({ url: 'https://example.com/interview.m4a' });

      expect(result.current.objectUrl).toBe('https://example.com/interview.m4a');
    });

    test('does not fetch anything without a url', () => {
      const { result } = renderHook(() => useMediaObjectUrl(null));

      expect(fetchFileAsObjectUrlFromUrl).not.toHaveBeenCalled();
      expect(result.current.objectUrl).toBeNull();
      expect(result.current.onMediaError()).toBe(false);
    });
  });
});
