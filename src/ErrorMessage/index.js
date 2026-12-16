import { memo, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { announce } from '../utils/announcer';

import * as styles from './styles.module.scss';

const ErrorMessage = ({ className = '', details = '', message = null, ...otherProps }) => {
  const { t } = useTranslation('components', { keyPrefix: 'errorMessage' });

  const detailsId = useId();

  const [isDetailsShown, setIsDetailsShown] = useState(false);

  const displayedMessage = message || t('defaultMessage');

  // It replaces the content that failed without moving focus.
  useEffect(() => {
    announce(displayedMessage, { isAssertive: true });
  }, [displayedMessage]);

  return <div className={`${styles.errorMessage} ${className}`} {...otherProps}>
    <p className={styles.message}>
      {displayedMessage}

      {!!details && <button
        aria-controls={detailsId}
        aria-expanded={isDetailsShown}
        className={styles.detailsButton}
        onClick={() => setIsDetailsShown(!isDetailsShown)}
        type="button"
      >
        {t(isDetailsShown ? 'hideDetailsButtonLabel' : 'showDetailsButtonLabel')}
      </button>}
    </p>

    {!!details && <div className={styles.details} hidden={!isDetailsShown} id={detailsId}>{details}</div>}
  </div>;
};

export default memo(ErrorMessage);
