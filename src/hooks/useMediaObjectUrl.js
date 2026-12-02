import { useCallback, useEffect, useState } from 'react';

import { MEDIA_PLAYBACK_CATEGORY, trackEventFactory } from '../utils/analytics';
import { fetchFileAsObjectUrlFromUrl } from '../utils/file';

const NO_MEDIA = { error: false, objectUrl: null };

const mediaPlaybackTracker = trackEventFactory(MEDIA_PLAYBACK_CATEGORY);

// The service worker adds the auth headers that a media element cannot send.
const canStreamMedia = () => !!navigator.serviceWorker?.controller;

// The worker adds headers only to video and audio requests, so images never stream.
const useMediaObjectUrl = (url, { isStreamable = true } = {}) => {
  // Read once: a worker that takes control later must not swap the source.
  const [canStream] = useState(canStreamMedia);
  const [failedStreamUrl, setFailedStreamUrl] = useState(null);
  const [fetchedMedia, setFetchedMedia] = useState(null);

  const shouldStream = canStream && isStreamable && !!url && url !== failedStreamUrl;

  const onMediaError = useCallback(() => {
    if (shouldStream) {
      mediaPlaybackTracker.track('Play media from a downloaded file', 'Media error');

      setFailedStreamUrl(url);
    }

    return shouldStream;
  }, [shouldStream, url]);

  useEffect(() => {
    if (!url || shouldStream) {
      return undefined;
    }

    if (isStreamable && url !== failedStreamUrl) {
      mediaPlaybackTracker.track('Play media from a downloaded file', 'No service worker');
    }

    const abortController = new AbortController();
    let fetchedObjectUrl = null;

    const fetchMedia = async () => {
      try {
        const objectUrl = await fetchFileAsObjectUrlFromUrl(url, { signal: abortController.signal });

        // Revoking right away keeps a fetch that resolves after unmount from leaking its blob.
        if (abortController.signal.aborted) {
          URL.revokeObjectURL(objectUrl);
        } else {
          fetchedObjectUrl = objectUrl;
          setFetchedMedia({ error: false, objectUrl, url });
        }
      } catch (error) {
        if (!abortController.signal.aborted) {
          console.warn('Error downloading the media attachment: ', error);

          setFetchedMedia({ error: true, objectUrl: null, url });
        }
      }
    };

    fetchMedia();

    return () => {
      abortController.abort();

      if (fetchedObjectUrl) {
        URL.revokeObjectURL(fetchedObjectUrl);
      }
    };
  }, [failedStreamUrl, isStreamable, shouldStream, url]);

  if (shouldStream) {
    return { error: false, objectUrl: url, onMediaError };
  }

  return { ...(fetchedMedia?.url === url ? fetchedMedia : NO_MEDIA), onMediaError };
};

export default useMediaObjectUrl;
