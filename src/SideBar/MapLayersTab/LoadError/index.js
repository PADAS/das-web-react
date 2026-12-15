import { useTranslation } from 'react-i18next';

import * as styles from './styles.module.scss';

const LoadError = ({ message, onRetry }) => {
  const { t } = useTranslation('layers', { keyPrefix: 'layerList.loadError' });

  return <div className={styles.loadError}>
    <p className={styles.message} role="alert">{message}</p>

    <button className={styles.retryButton} onClick={onRetry} type="button">{t('retryButtonLabel')}</button>
  </div>;
};

export default LoadError;
