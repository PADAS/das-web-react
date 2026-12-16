import { memo, useCallback, useContext, useEffect, useState } from 'react';
import Dropdown from 'react-bootstrap/Dropdown';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ChatIcon } from '../common/images/icons/chat-icon.svg';

import { allSubjects } from '../selectors/subjects';
import {
  fetchAllMessages,
  fetchMessagesSuccess,
  fetchUnreadMessagesCount,
  updateMessageFromRealtime,
  updateUnreadMessagesCount,
} from '../ducks/messaging';
import MessageContext from '../InReach/context';
import useCountAnnouncement from '../hooks/useCountAnnouncement';

import Badge from '../Badge';
import MessagesModal from '../MessagesModal';
import SleepDetector from '../SleepDetector';
import StateManagedSocketConsumer from '../StateManagedSocketConsumer';
import WithMessageContext from '../InReach';

import * as styles from './styles.module.scss';

const MENU_MESSAGES_PAGE_SIZE = 100;
const RADIO_MESSAGE_REALTIME = 'radio_message';
const SLEEP_DETECTION_INTERVAL = 60000;

const MessageMenu = () => {
  const { t } = useTranslation('top-bar', { keyPrefix: 'nav.messageMenu' });

  const subjects = useSelector(allSubjects);

  const messageContext = useContext(MessageContext);

  const [hasCheckedUnreadMessages, setHasCheckedUnreadMessages] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const messageDispatch = messageContext.dispatch;
  const unreadMessagesCount = messageContext.state.unreadMessagesCount;

  const canShowMessageMenu = !!messageContext.state.results.length
    || subjects.some((subject) => !!subject?.messaging?.length);

  useCountAnnouncement(
    unreadMessagesCount,
    t('unreadToggleLabel', { count: unreadMessagesCount }),
    { isActive: canShowMessageMenu && hasCheckedUnreadMessages }
  );

  const checkForUnreadMessages = useCallback(async () => {
    try {
      const response = await fetchUnreadMessagesCount();

      messageDispatch(updateUnreadMessagesCount(response.data.data.count));
    } catch (error) {
      console.warn('error checking for unread messages', { error });
    }

    setHasCheckedUnreadMessages(true);
  }, [messageDispatch]);

  const fetchMenuMessages = useCallback(async () => {
    try {
      const results = await fetchAllMessages({ page_size: MENU_MESSAGES_PAGE_SIZE });

      messageDispatch(fetchMessagesSuccess({ results: results ?? [] }));
    } catch (error) {
      console.warn('error fetching messages', { error });
    }
  }, [messageDispatch]);

  const onToggleMenu = (shouldOpenMenu) => {
    setIsMenuOpen(shouldOpenMenu);
    setSelectedSubject(null);
  };

  // Following a link in the menu, such as a subject's, leaves it behind.
  const onMenuClick = (event) => {
    if (event.target.closest('a[href]')) {
      onToggleMenu(false);
    }
  };

  useEffect(() => {
    // State is only set once the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    checkForUnreadMessages();
  }, [checkForUnreadMessages, messageContext.state.results]);

  if (!canShowMessageMenu) {
    return null;
  }

  return <Dropdown align="end" className={styles.messageMenu} onToggle={onToggleMenu} show={isMenuOpen}>
    <Dropdown.Toggle
      aria-label={unreadMessagesCount ? t('unreadToggleLabel', { count: unreadMessagesCount }) : t('toggleLabel')}
      as="button"
      className={styles.messageMenuToggle}
      title={t('toggleLabel')}
      type="button"
    >
      <ChatIcon aria-hidden="true" className={styles.messageIcon} />

      {!!unreadMessagesCount && <Badge aria-hidden="true" className={styles.badge} count={unreadMessagesCount} />}
    </Dropdown.Toggle>

    <Dropdown.Menu onClick={onMenuClick}>
      <MessagesModal onSelectSubject={setSelectedSubject} selectedSubject={selectedSubject} />
    </Dropdown.Menu>

    <StateManagedSocketConsumer
      callback={(payload) => messageDispatch(updateMessageFromRealtime(payload.data))}
      onStateMismatch={fetchMenuMessages}
      type={RADIO_MESSAGE_REALTIME}
    />

    <SleepDetector interval={SLEEP_DETECTION_INTERVAL} onSleepDetected={fetchMenuMessages} />
  </Dropdown>;
};

const MessageMenuWithContext = (props) => <WithMessageContext>
  <MessageMenu {...props} />
</WithMessageContext>;

export default memo(MessageMenuWithContext);
