import { useTranslation } from 'react-i18next';

import EarthRangerLogo from '../EarthRangerLogo';
import LoadingStatus from '../LoadingStatus';

import * as styles from './styles.module.scss';

const EarthRangerIconLoadingOverlay = () => {
  const { t } = useTranslation('components', { keyPrefix: 'earthRangerIconLoadingOverlay' });

  return <LoadingStatus
    className={styles.wrapper}
    // It shows while the app boots, before the translations may have loaded.
    label={t('loadingMessage', { defaultValue: 'Loading EarthRanger' })}
  >
    <EarthRangerLogo alt="" className={styles.logo} type="vertical" />
  </LoadingStatus>;
};

export default EarthRangerIconLoadingOverlay;
