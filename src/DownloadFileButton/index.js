import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ReactComponent as CrossIcon } from '../common/images/icons/cross.svg';
import { ReactComponent as DownloadArrowIcon } from '../common/images/icons/download-arrow.svg';

import useFileDownload, { DOWNLOAD_RESULTS } from '../hooks/useFileDownload';
import { saveObjectUrlAsFile } from '../utils/download';

import * as styles from './styles.module.scss';

const ANNOUNCEMENT_KEY_BY_DOWNLOAD_RESULT = {
  [DOWNLOAD_RESULTS.CANCELED]: 'canceledAnnouncement',
  [DOWNLOAD_RESULTS.FAILED]: 'failedAnnouncement',
  [DOWNLOAD_RESULTS.SUCCEEDED]: 'succeededAnnouncement',
};

const DownloadFileButton = ({
  buttonClassName = '',
  buttonRef = null,
  className = '',
  disabled = false,
  fileName,
  objectUrl = null,
  onDownload = null,
  url,
  ...otherProps
}) => {
  const { t } = useTranslation('components', { keyPrefix: 'downloadFileButton' });

  const { cancelDownload, downloadFile, downloadRatio, isDownloading } = useFileDownload();

  const [announcement, setAnnouncement] = useState('');

  const onClick = async () => {
    if (isDownloading) {
      cancelDownload();
    } else if (objectUrl) {
      onDownload?.();

      saveObjectUrlAsFile(objectUrl, fileName);
    } else {
      onDownload?.();

      setAnnouncement(t('startedAnnouncement', { fileName }));

      const downloadResult = await downloadFile(url, { filename: fileName });

      setAnnouncement(t(ANNOUNCEMENT_KEY_BY_DOWNLOAD_RESULT[downloadResult], { fileName }));
    }
  };

  return <span className={`${styles.downloadFileButton} ${className}`} {...otherProps}>
    <button
      aria-label={t(isDownloading ? 'cancelButtonLabel' : 'downloadButtonLabel', { fileName })}
      className={buttonClassName}
      disabled={disabled}
      onClick={onClick}
      ref={buttonRef}
      title={t(isDownloading ? 'cancelButtonLabel' : 'downloadButtonLabel', { fileName })}
      type="button"
    >
      {isDownloading ? <CrossIcon aria-hidden="true" /> : <DownloadArrowIcon aria-hidden="true" />}
    </button>

    {isDownloading && <span
      aria-label={t('progressLabel', { fileName })}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={downloadRatio === null ? undefined : Math.round(downloadRatio * 100)}
      className={`${styles.progress} ${downloadRatio === null ? styles.indeterminate : ''}`}
      role="progressbar"
      style={{ '--download-progress': `${Math.round((downloadRatio ?? 0) * 100)}%` }}
    />}

    <span className="sr-only" role="status">{announcement}</span>
  </span>;
};

export default DownloadFileButton;
