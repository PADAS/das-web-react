import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { ReactComponent as CloseButtonIcon } from '../../common/images/icons/close-button.svg';
import { ReactComponent as TipIcon } from '../../common/images/icons/tips-and-updates.svg';

import * as styles from './styles.module.scss';

// A step shows an image, or any element in the image's place such as an
// animation. With onMediaClick it becomes a button that leads to the feature.
const renderMedia = (step) => {
  const media = step.media
    ?? (!!step.image && <img alt={step.image.alt ?? ''} className={styles.image} src={step.image.src} />);

  if (!media) {
    return null;
  }

  if (step.onMediaClick) {
    return <button aria-label={step.mediaLabel} className={styles.mediaButton} onClick={step.onMediaClick} type="button">
      {media}
    </button>;
  }

  return step.media ? <div className={styles.media}>{media}</div> : media;
};

const Card = ({ doneButtonLabel, onBack, onClose, onDone, onNext, step, stepCount, stepIndex, titleId }) => {
  const { t } = useTranslation('components', { keyPrefix: 'featureTip.card' });

  const primaryButtonRef = useRef(null);

  const isLastStep = stepIndex === stepCount - 1;
  const isBadgeInline = step.badgePlacement === 'inline';

  const badge = !!step.badge && <span className={styles.badge}>{step.badge}</span>;

  // Back leaves on the first step, so focus moves on before it does.
  const onBackClick = () => {
    if (stepIndex === 1) primaryButtonRef.current?.focus();
    onBack();
  };

  return <div className={styles.card}>
    <div className={styles.header}>
      <div className={styles.headings}>
        {!isBadgeInline && badge}

        <div className={styles.titleRow}>
          <TipIcon aria-hidden="true" className={styles.tipIcon} />

          <h2 className={styles.title} id={titleId}>{step.title}</h2>

          {isBadgeInline && badge}
        </div>
      </div>

      <button aria-label={t('dismissButtonLabel')} className={styles.dismissButton} onClick={onClose} type="button">
        <CloseButtonIcon aria-hidden="true" />
      </button>
    </div>

    <div className={styles.content}>
      {renderMedia(step)}

      <p className={styles.body}>{step.body}</p>

      <div className={styles.footer}>
        {stepCount > 1 && <span className={styles.stepCount}>
          {t('stepCountLabel', { current: stepIndex + 1, total: stepCount })}
        </span>}

        {stepIndex > 0 && <button className={styles.backButton} onClick={onBackClick} type="button">
          {t('backButtonLabel')}
        </button>}

        <button
          className={styles.primaryButton}
          onClick={isLastStep ? onDone : onNext}
          ref={primaryButtonRef}
          type="button"
        >
          {isLastStep ? doneButtonLabel ?? t('closeButtonLabel') : t('nextButtonLabel')}
        </button>
      </div>
    </div>
  </div>;
};

export default Card;
