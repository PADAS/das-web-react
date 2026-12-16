import { memo, useId, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import { useTranslation } from 'react-i18next';

import * as styles from './styles.module.scss';

const ErrorMessages = ({ errorData, onClose, title }) => {
  const { t } = useTranslation('reports', { keyPrefix: 'errorMessages' });

  const errorListId = useId();

  const [isErrorListShown, setIsErrorListShown] = useState(false);

  return <Alert
    className={styles.alert}
    closeLabel={t('closeButtonLabel')}
    dismissible
    onClose={onClose}
  >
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
  </Alert>;
};

export default memo(ErrorMessages);
