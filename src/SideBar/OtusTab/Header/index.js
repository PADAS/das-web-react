import { memo, useId } from 'react';
import { useTranslation } from 'react-i18next';

import { ReactComponent as CrossIcon } from '../../../common/images/icons/cross.svg';
import { ReactComponent as ManageSearchIcon } from '../../../common/images/icons/manage-search.svg';
import { ReactComponent as PlusCircleIcon } from '../../../common/images/icons/plus-circle.svg';

import * as styles from './styles.module.scss';

const Header = ({ isBooting = false, isRecentOpen = false, onClose, onNewConversation, onToggleRecent, titleId }) => {
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.otusTab.header' });

  const startingDescriptionId = useId();

  // Still focusable while Atlas starts, so the reason it waits can be heard.
  const onClickNewConversation = () => {
    if (!isBooting) onNewConversation();
  };

  return <header className={styles.header}>
    <button
      aria-describedby={isBooting ? startingDescriptionId : undefined}
      aria-disabled={isBooting}
      aria-label={t('newConversationButtonLabel')}
      className={styles.newConversationButton}
      onClick={onClickNewConversation}
      title={isBooting ? t('startingTooltip') : t('newConversationButtonLabel')}
      type="button"
    >
      <PlusCircleIcon aria-hidden="true" className={styles.newConversationButtonIcon} />
    </button>

    <span hidden id={startingDescriptionId}>{t('startingTooltip')}</span>

    <div className={styles.titleGroup}>
      <h3 className={styles.title} id={titleId}>{t('title')}</h3>

      <span className={styles.betaBadge}>{t('betaBadgeLabel')}</span>
    </div>

    <div className={styles.actions}>
      <button
        aria-pressed={isRecentOpen}
        className={styles.recentButton}
        onClick={onToggleRecent}
        title={t('recentButtonLabel')}
        type="button"
      >
        <ManageSearchIcon aria-hidden="true" className={styles.recentButtonIcon} />

        {t('recentButtonLabel')}
      </button>

      <button
        aria-label={t('closeButtonLabel')}
        className={styles.closeButton}
        onClick={onClose}
        title={t('closeButtonLabel')}
        type="button"
      >
        <CrossIcon aria-hidden="true" className={styles.closeButtonIcon} />
      </button>
    </div>
  </header>;
};

export default memo(Header);
