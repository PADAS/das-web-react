import { memo, useContext, useEffect, useState } from 'react';
import Collapse from 'react-bootstrap/Collapse';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowDownSimpleIcon } from '../../../common/images/icons/arrow-down-simple.svg';
import { ReactComponent as ArrowUpSimpleIcon } from '../../../common/images/icons/arrow-up-simple.svg';
import { ReactComponent as AttachmentIcon } from '../../../common/images/icons/attachment.svg';
import { ReactComponent as DownloadArrowIcon } from '../../../common/images/icons/download-arrow.svg';
import { ReactComponent as ExpandArrowIcon } from '../../../common/images/icons/expand-arrow.svg';
import { ReactComponent as ImageIcon } from '../../../common/images/icons/image.svg';
import { ReactComponent as PlayCircleIcon } from '../../../common/images/icons/play-circle.svg';
import { ReactComponent as TrashCanIcon } from '../../../common/images/icons/trash-can.svg';
import { ReactComponent as VideoIcon } from '../../../common/images/icons/video.svg';
import { ReactComponent as VolumeIcon } from '../../../common/images/icons/volume.svg';

import { addModal } from '../../../ducks/modals';
import { downloadFileFromUrl } from '../../../utils/download';
import { fetchImageAsBase64FromUrl } from '../../../utils/file';
import { format, STANDARD_DATE_FORMAT } from '../../../utils/datetime';
import getSharedUploadFailureReasonLabel from '../../../SchemaForm/utils/getSharedUploadFailureReasonLabel';
import { TrackerContext } from '../../../utils/analytics';
import useMediaObjectUrl from '../../../hooks/useMediaObjectUrl';

import LoadingOverlay from '../../../LoadingOverlay';
import MediaModal from '../../../MediaModal';

import * as activitySectionStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

const ANNOUNCEMENT_KEY_BY_UPLOAD_STATUS = {
  complete: 'uploadSucceededAnnouncement',
  failed: 'uploadFailedAnnouncement',
  in_progress: 'uploadStartedAnnouncement',
};
const ATTACHMENT_ANALYTICS_LABEL = 'attachment';

const useBase64ImageSource = (url) => {
  const [downloadedImage, setDownloadedImage] = useState(null);

  useEffect(() => {
    if (!url) {
      return undefined;
    }

    let isCancelled = false;

    const downloadSource = async () => {
      try {
        const source = await fetchImageAsBase64FromUrl(url);
        if (!isCancelled) {
          setDownloadedImage({ source, url });
        }
      } catch (error) {
        // Attachment urls are signed and expire, so a rejection is expected.
        console.warn('Error downloading the attachment image: ', error);
      }
    };

    downloadSource();

    return () => {
      isCancelled = true;
    };
  }, [url]);

  return downloadedImage?.url === url ? downloadedImage.source : null;
};

const MediaAttachmentPreview = ({ attachment, fileName, isOpen, t }) => {
  // Keyed by object url so reopening the row, which fetches a fresh one, retries playback.
  const [failedObjectUrl, setFailedObjectUrl] = useState(null);
  const [hasRequestedPlayback, setHasRequestedPlayback] = useState(false);

  // Media is downloaded whole, so opening the card alone must not start it.
  const { error, objectUrl } = useMediaObjectUrl(isOpen && hasRequestedPlayback ? attachment.url : null);

  if (!hasRequestedPlayback) {
    return <button
      className={activitySectionStyles.mediaPlayButton}
      onClick={() => setHasRequestedPlayback(true)}
      type="button"
      >
      <PlayCircleIcon aria-hidden="true" />

      {t('playButtonLabel', { fileName })}
    </button>;
  }

  if (error || (objectUrl && objectUrl === failedObjectUrl)) {
    return <p
      className={activitySectionStyles.mediaLoadError}
      data-testid={`activitySection-mediaError-${attachment.id}`}
      >
      {t('mediaLoadErrorMessage')}
    </p>;
  }

  if (!objectUrl) {
    return <div className={activitySectionStyles.mediaLoadingContainer}>
      <LoadingOverlay data-testid={`activitySection-mediaLoading-${attachment.id}`} />
    </div>;
  }

  if (attachment.file_type === 'audio') {
    return <audio
      aria-label={t('audioPreviewAlt', { fileName })}
      className={activitySectionStyles.attachmentAudioPreview}
      controls
      data-testid={`activitySection-audio-${attachment.id}`}
      onError={() => setFailedObjectUrl(objectUrl)}
      src={objectUrl}
    />;
  }

  return <video
    aria-label={t('videoPreviewAlt', { fileName })}
    className={activitySectionStyles.attachmentVideoPreview}
    controls
    data-testid={`activitySection-video-${attachment.id}`}
    onError={() => setFailedObjectUrl(objectUrl)}
    src={objectUrl}
  />;
};

const AttachmentListItem = ({
  attachment,
  isOpen = false,
  onCollapse = null,
  onDelete = null,
  onExpand = null,
  ref,
  upload = null,
}) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('details-view', { keyPrefix: 'attachmentListItem' });
  const { t: tAttachmentField } = useTranslation('schema-form', { keyPrefix: 'fields.attachment' });

  const tracker = useContext(TrackerContext);

  const [uploadAnnouncement, setUploadAnnouncement] = useState('');

  const isImageAttachment = attachment.file_type === 'image';
  const isVideoAttachment = attachment.file_type === 'video';
  const isAudioAttachment = attachment.file_type === 'audio';
  const isPlayableAttachment = isVideoAttachment || isAudioAttachment;

  const imageIconSource = useBase64ImageSource(isImageAttachment ? attachment.images?.icon : null);
  const imageOriginalSource = useBase64ImageSource(isImageAttachment ? attachment.images?.original : null);
  const imageThumbnailSource = useBase64ImageSource(isImageAttachment ? attachment.images?.thumbnail : null);

  const isNew = !attachment.id;
  const fileName = attachment.filename || attachment.name;
  const updateDate = attachment.updates?.[0]?.time ? new Date(attachment.updates[0].time) : null;

  const defaultImageSource = imageOriginalSource || imageThumbnailSource;

  // Videos get no `src`: MediaModal fetches its own object url so playback does not break when
  // this row collapses and revokes the one behind the inline player.
  const onShowFullScreen = (event) => {
    event.stopPropagation();

    dispatch(addModal({
      content: MediaModal,
      mediaType: isVideoAttachment ? 'video' : 'image',
      src: isVideoAttachment ? null : defaultImageSource,
      title: fileName,
      tracker,
      url: attachment.url,
    }));

    tracker.track(`View fullscreen ${attachment.file_type} from activity section`);
  };

  const onClickDownloadIcon = () => {
    downloadFileFromUrl(attachment.url, { filename: fileName });

    tracker.track('Download attachment');
  };

  const onClickDeleteIcon = () => onDelete(attachment);

  const onToggleCollapseRow = () => (isOpen ? onCollapse : onExpand)(attachment, ATTACHMENT_ANALYTICS_LABEL);

  const onClickCollapseToggleButton = (event) => {
    event.preventDefault();
    event.stopPropagation();

    onToggleCollapseRow();
  };

  useEffect(() => {
    if (upload?.status) {
      // A live region announces a text change, not the text it mounts with.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUploadAnnouncement(tAttachmentField(ANNOUNCEMENT_KEY_BY_UPLOAD_STATUS[upload.status], { count: 1, fileName }));
    }
  }, [fileName, tAttachmentField, upload?.status]);

  if (isImageAttachment || isPlayableAttachment) {
    return <li className={activitySectionStyles.listItem} ref={ref}>
      <div
        className={`${activitySectionStyles.itemRow} ${activitySectionStyles.collapseRow}`}
        onClick={onToggleCollapseRow}
      >
        {isImageAttachment && imageIconSource
          ? <img
            alt=""
            className={activitySectionStyles.attachmentThumbnail}
            src={imageIconSource}
          />
          : <div className={activitySectionStyles.itemIcon}>
            {isVideoAttachment && <VideoIcon aria-hidden="true" />}
            {isAudioAttachment && <VolumeIcon aria-hidden="true" />}
            {isImageAttachment && <ImageIcon aria-hidden="true" />}
          </div>}

        <div className={activitySectionStyles.itemDetails}>
          <p className={activitySectionStyles.itemTitle}>{fileName}</p>

          {updateDate && <time
            className={activitySectionStyles.itemDate}
            data-testid={`activitySection-dateTime-${attachment.id}`}
            dateTime={updateDate.toISOString()}
          >
            {format(updateDate, STANDARD_DATE_FORMAT)}
          </time>}
        </div>

        <div className={activitySectionStyles.itemActionButtonContainer}>
          {!isAudioAttachment && <button
            aria-label={t('fullViewButtonTooltip', { fileName })}
            className={`${activitySectionStyles.actionButton} ${styles.largeActionIcon}`}
            onClick={onShowFullScreen}
            title={t('fullViewButtonTooltip', { fileName })}
            type="button"
          >
            <ExpandArrowIcon aria-hidden="true" data-testid="expand-arrow-icon" />
          </button>}
        </div>

        <div className={activitySectionStyles.itemActionButtonContainer}>
          <button
            aria-expanded={isOpen}
            aria-label={t(
              isOpen ? 'collapseOpenButtonLabel' : 'collapseClosedButtonLabel',
              { fileName }
            )}
            className={`${activitySectionStyles.actionButton} ${activitySectionStyles.collapseToggleButton}`}
            onClick={onClickCollapseToggleButton}
            title={t(
              isOpen ? 'collapseOpenButtonLabel' : 'collapseClosedButtonLabel',
              { fileName }
            )}
            type="button"
          >
            {isOpen
              ? <ArrowUpSimpleIcon aria-hidden="true" data-testid={`activitySection-arrowUp-${attachment.id}`} />
              : <ArrowDownSimpleIcon aria-hidden="true" data-testid={`activitySection-arrowDown-${attachment.id}`} />}
          </button>
        </div>
      </div>

      <Collapse
        className={activitySectionStyles.collapse}
        data-testid={`activitySection-collapse-${attachment.id}`}
        in={isOpen}
      >
        <div>
          <div>
            {isImageAttachment && <img
              alt={t('imagePreviewAlt', { fileName })}
              className={activitySectionStyles.attachmentImagePreview}
              onClick={onShowFullScreen}
              src={defaultImageSource}
            />}

            {isPlayableAttachment && <MediaAttachmentPreview
              attachment={attachment}
              fileName={fileName}
              isOpen={isOpen}
              t={t}
            />}
          </div>
        </div>
      </Collapse>
    </li>;
  }

  return <li
      className={`${activitySectionStyles.listItem} ${activitySectionStyles.itemRow} ${activitySectionStyles.nonImageAttachment}`}
      ref={ref}
    >
    <div className={activitySectionStyles.itemIcon}>
      {upload?.status === 'in_progress'
        ? <span
          aria-hidden="true"
          className={`${styles.uploadProgress} ${upload.progress === null ? styles.indeterminate : ''}`}
          data-testid={`activitySection-uploadProgress-${upload.uploadId}`}
          style={{ '--upload-progress': `${Math.round((upload.progress ?? 0) * 100)}%` }}
        />
        : <AttachmentIcon aria-hidden="true" data-testid="attachment-icon" />}
    </div>

    <div className={activitySectionStyles.itemDetails}>
      <p className={`${activitySectionStyles.itemTitle} ${isNew ? activitySectionStyles.unsaved : ''}`}>{fileName}</p>

      {upload?.status === 'failed' && <p className={styles.uploadError}>
        {getSharedUploadFailureReasonLabel([upload.reason]) || tAttachmentField('uploadErrorLabel')}
      </p>}

      <span className="sr-only" role="status">{uploadAnnouncement}</span>

      {updateDate && <time
        className={activitySectionStyles.itemDate}
        data-testid={`activitySection-dateTime-${attachment.id}`}
        dateTime={updateDate.toISOString()}
      >
        {format(updateDate, STANDARD_DATE_FORMAT)}
      </time>}
    </div>

    <div className={activitySectionStyles.itemActionButtonContainer}>
      <button
        aria-label={t(isNew ? 'deleteButtonTooltip' : 'downloadButtonTooltip', { fileName })}
        className={`${activitySectionStyles.actionButton} ${styles.largeActionIcon}`}
        onClick={isNew ? onClickDeleteIcon : onClickDownloadIcon}
        title={t(isNew ? 'deleteButtonTooltip' : 'downloadButtonTooltip', { fileName })}
        type="button"
      >
        {isNew
          ? <TrashCanIcon aria-hidden="true" data-testid={`activitySection-trashCan-${fileName}`} />
          : <DownloadArrowIcon aria-hidden="true" data-testid={`activitySection-downloadArrow-${attachment.id}`} />}
      </button>
    </div>

    <div className={activitySectionStyles.itemActionButtonContainer} />
  </li>;
};

export default memo(AttachmentListItem);
