import { useTranslation } from 'react-i18next';

import EarthRangerLogo from '../EarthRangerLogo';

import * as styles from './styles.module.scss';

const EarthRangerIconLoadingOverlay = () => {
  const { t } = useTranslation('components', { keyPrefix: 'earthRangerIconLoadingOverlay' });

  return <div className={styles.wrapper} role="status">
    <EarthRangerLogo alt="" className={styles.logo} type="vertical" />

    {/* It shows while the app boots, before the translations may have loaded. */}
    <p className="sr-only">{t('loadingMessage', { defaultValue: 'Loading EarthRanger…' })}</p>
  </div>;
};

export default EarthRangerIconLoadingOverlay;
