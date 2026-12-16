import { memo } from 'react';
import Modal from 'react-bootstrap/Modal';
import { useTranslation } from 'react-i18next';

import { DAS_HOST } from '../constants';

import * as styles from './styles.module.scss';

const ALERTS_URL = `${DAS_HOST}/alerts`;

// The alerts page shows its own skeleton once it starts, so a loader here
// would only flash before it.
const AlertsModal = ({ title }) => {
  const { t } = useTranslation('menu-drawer', { keyPrefix: 'alertsModal' });

  return <>
    <Modal.Header closeButton>
      <Modal.Title>{title}</Modal.Title>
    </Modal.Header>

    <Modal.Body className={styles.body}>
      <iframe className={styles.alerts} src={ALERTS_URL} title={t('iframeTitle')} />

      <p className={styles.message}>{t('iframeBottomMessage')}</p>
    </Modal.Body>
  </>;
};

export default memo(AlertsModal);
