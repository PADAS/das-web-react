import { useEffect, useId, useRef } from 'react';
import MoonLoader from 'react-spinners/MoonLoader';
import { useTranslation } from 'react-i18next';

import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../utils/announcer';

import * as styles from './styles.module.scss';

const DEFAULT_LOADER_SIZE = 50;

const LoadingOverlay = ({
  children = null,
  className = '',
  isDecorative = false,
  loaderSize = DEFAULT_LOADER_SIZE,
  message = '',
  style = {},
  ...otherProps
}) => {
  const { t } = useTranslation('components', { keyPrefix: 'loadingOverlay' });

  const overlayRef = useRef(null);

  const messageId = useId();

  // It shows while the app boots, before the translations may have loaded.
  const displayedMessage = message || t('defaultMessage', { defaultValue: 'Loading' });
  // Controls described by the message already read it, and must stay usable.
  const hasDescribedControls = typeof children === 'function';
  // A decorative overlay's caller reports the loading on its own.
  const shouldReportLoading = !isDecorative && !hasDescribedControls;

  useEffect(
    () => shouldReportLoading ? announce(displayedMessage, { delay: LOADING_ANNOUNCEMENT_DELAY }) : undefined,
    [displayedMessage, shouldReportLoading]
  );

  useEffect(() => {
    // The overlay covers its parent, so that is what is busy while it shows,
    // unless something else already says whether it is.
    const coveredElement = overlayRef.current.parentElement;
    const shouldMarkBusy = shouldReportLoading && !coveredElement.hasAttribute('aria-busy');

    if (shouldMarkBusy) {
      coveredElement.setAttribute('aria-busy', 'true');
    }

    return () => {
      if (shouldMarkBusy) {
        coveredElement.removeAttribute('aria-busy');
      }
    };
  }, [shouldReportLoading]);

  return <div
    aria-hidden={isDecorative || undefined}
    className={`${styles.overlay} ${className}`}
    ref={overlayRef}
    style={style}
    {...otherProps}
  >
    <MoonLoader aria-hidden color="var(--er-ui-text-primary-text-reversed)" size={loaderSize} />

    <span className={message ? styles.message : 'sr-only'} id={messageId}>{displayedMessage}</span>

    {typeof children === 'function' ? children({ messageId: message ? messageId : undefined }) : children}
  </div>;
};

export default LoadingOverlay;
