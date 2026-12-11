import { useCallback, useEffect, useRef, useState } from 'react';

import { downloadFileWithResume } from '../../utils/download';

export const DOWNLOAD_RESULTS = { CANCELED: 'canceled', FAILED: 'failed', SUCCEEDED: 'succeeded' };

const useFileDownload = () => {
  const abortControllerRef = useRef(null);

  const [download, setDownload] = useState(null);

  const cancelDownload = useCallback(() => abortControllerRef.current?.abort(), []);

  const downloadFile = useCallback(async (url, options) => {
    if (abortControllerRef.current) {
      return null;
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setDownload({ ratio: null });

    try {
      await downloadFileWithResume(url, {
        ...options,
        onProgress: (received, total) => setDownload({ ratio: total ? Math.min(received / total, 1) : null }),
        signal: abortController.signal,
      });

      return DOWNLOAD_RESULTS.SUCCEEDED;
    } catch (error) {
      if (abortController.signal.aborted) {
        return DOWNLOAD_RESULTS.CANCELED;
      }

      console.warn('Error downloading the file: ', error);

      return DOWNLOAD_RESULTS.FAILED;
    } finally {
      abortControllerRef.current = null;
      setDownload(null);
    }
  }, []);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  return { cancelDownload, downloadFile, downloadRatio: download?.ratio ?? null, isDownloading: !!download };
};

export default useFileDownload;
