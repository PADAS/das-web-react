import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { downloadFileInRanges } from '../../utils/download';

const useFileDownload = () => {
  const { i18n } = useTranslation();

  const [downloadRatio, setDownloadRatio] = useState(null);

  const isDownloading = downloadRatio !== null;
  const downloadPercent = isDownloading
    ? new Intl.NumberFormat(i18n.language, { style: 'percent' }).format(downloadRatio)
    : null;

  const downloadFile = useCallback(async (url, options) => {
    setDownloadRatio(0);

    try {
      await downloadFileInRanges(url, {
        ...options,
        onProgress: (received, total) => setDownloadRatio(total ? Math.floor((received * 100) / total) / 100 : 0),
      });
    } catch (error) {
      console.warn('Error downloading the file: ', error);
    } finally {
      setDownloadRatio(null);
    }
  }, []);

  return { downloadFile, downloadPercent, isDownloading };
};

export default useFileDownload;
