import { memo, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ReactComponent as CrossIcon } from '../common/images/icons/cross.svg';

import { announce } from '../utils/announcer';

import * as styles from './styles.module.scss';

const ErrorMessages = ({ errorData, onClose, title }) => {
  const { t } = useTranslation('reports', { keyPrefix: 'errorMessages' });

  const errorListId = useId();

  const [isErrorListShown, setIsErrorListShown] = useState(false);

  // Each failure brings new errorData. A live region here would read it all
  // again each time the details toggle changes.
  useEffect(() => {
    announce(title, { isAssertive: true });
  }, [errorData, title]);

  return <div className={styles.errorMessages}>
    <div className={styles.content}>
      <p className={styles.title}>{title}</p>

      <button
        aria-controls={errorListId}
        aria-expanded={isErrorListShown}
        className={styles.detailsButton}
        onClick={() => setIsErrorListShown(!isErrorListShown)}
        type="button"
      >
        {t(isErrorListShown ? 'hideDetailsButtonLabel' : 'showDetailsButtonLabel')}
      </button>

      <ul className={styles.errorList} hidden={!isErrorListShown} id={errorListId}>
        {errorData.map((error) => <li key={`${error.label} ${error.message}`}>
          <strong>{error.label}</strong>{error.message && <span>: {error.message}</span>}
        </li>)}
      </ul>
    </div>

    <button
      aria-label={t('closeButtonLabel')}
      className={styles.closeButton}
      onClick={onClose}
      title={t('closeButtonLabel')}
      type="button"
    >
      <CrossIcon aria-hidden="true" />
    </button>
  </div>;
};

export default memo(ErrorMessages);
