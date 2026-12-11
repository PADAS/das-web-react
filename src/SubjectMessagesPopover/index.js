import { memo, useState } from 'react';
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Popover from 'react-bootstrap/Popover';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ChatIcon } from '../common/images/icons/chat-icon.svg';

import { calcDisplayNameForSubject } from '../utils/subjects';
import { SENDER_DETAIL_STYLES } from '../MessageList/SenderDetails';
import { useMessagesPermissions } from '../hooks/usePermissions';

import MessageInput from '../MessageInput';
import ParamFedMessageList from '../MessageList/ParamFedMessageList';
import SubjectControlButton from '../SubjectControls/button';
import SubjectLink from '../SubjectLink';

import * as styles from './styles.module.scss';

const SubjectMessagesPopover = ({ className = '', subject = null, ...restProps }) => {
  const location = useLocation();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectMessagesPopover' });

  const { hasMessagesCreatePermission } = useMessagesPermissions();

  const [isPopoverShown, setIsPopoverShown] = useState(false);
  const [popoverLocationKey, setPopoverLocationKey] = useState(location.key);

  // Following the subject link leaves the popover behind.
  if (location.key !== popoverLocationKey) {
    setPopoverLocationKey(location.key);
    setIsPopoverShown(false);
  }

  if (!subject) {
    return null;
  }

  const popover = <Popover className={styles.popover}>
    <Popover.Header>
      <h6>
        <ChatIcon aria-hidden="true" /> <SubjectLink subject={subject}>
          {calcDisplayNameForSubject(subject)}
        </SubjectLink>
      </h6>
    </Popover.Header>

    <Popover.Body>
      <ParamFedMessageList
        isReverse
        params={{ subject_id: subject.id }}
        senderDetailStyle={SENDER_DETAIL_STYLES.SHORT}
      />

      {hasMessagesCreatePermission && <MessageInput subjectId={subject.id} />}
    </Popover.Body>
  </Popover>;

  return <OverlayTrigger
      flip
      onToggle={setIsPopoverShown}
      overlay={popover}
      placement="auto"
      rootClose
      shouldUpdatePosition
      show={isPopoverShown}
      trigger="click"
    >
    <SubjectControlButton
      buttonClassName={`${className} ${styles.button}`}
      containerClassName={styles.container}
      labelText={t('label')}
      data-testid="subject-messages-popover"
      {...restProps}
    />
  </OverlayTrigger>;
};

export default memo(SubjectMessagesPopover);
