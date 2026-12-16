import { useEffect, useId, useRef } from 'react';
import MoonLoader from 'react-spinners/MoonLoader';
import { useTranslation } from 'react-i18next';

import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../utils/announcer';

import * as styles from './styles.module.scss';

const DEFAULT_LOADER_SIZE = 50;

const LoadingOverlay = ({
  children = null,
  className = '',
  loaderSize = DEFAULT_LOADER_SIZE,
  message = '',
  style = {},
  ...otherProps
}) => {
  const { t } = useTranslation('components', { keyPrefix: 'loadingOverlay' });

  const overlayRef = useRef(null);

  const messageId = useId();

  const displayedMessage = message || t('defaultMessage');

  useEffect(() => announce(displayedMessage, { delay: LOADING_ANNOUNCEMENT_DELAY }), [displayedMessage]);

  useEffect(() => {
    // The overlay covers its parent, so that is what is busy while it shows.
    const coveredElement = overlayRef.current.parentElement;
    coveredElement.setAttribute('aria-busy', 'true');

    return () => coveredElement.removeAttribute('aria-busy');
  }, []);

  return <div className={`${styles.overlay} ${className}`} ref={overlayRef} style={style} {...otherProps}>
    <MoonLoader aria-hidden color="var(--er-ui-text-primary-text-reversed)" size={loaderSize} />

    <span className={message ? styles.message : 'sr-only'} id={messageId}>{displayedMessage}</span>

    {typeof children === 'function' ? children({ messageId: message ? messageId : undefined }) : children}
  </div>;
};

export default LoadingOverlay;
