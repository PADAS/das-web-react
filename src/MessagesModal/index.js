import { memo, useEffect, useMemo, useState }  from 'react';
import Button from 'react-bootstrap/Button';
import Modal from 'react-bootstrap/Modal';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as EditIcon } from '../common/images/icons/edit.svg';

import { extractSubjectFromMessage } from '../utils/messaging';
import { calcDisplayNameForSubject } from '../utils/subjects';
import { SENDER_DETAIL_STYLES } from '../MessageList/SenderDetails';
import { useMessagesPermissions } from '../hooks/usePermissions';

import MessageInput from '../MessageInput';
import MessageSummaryList from '../MessageList/MessageSummaryList';
import MessagingSelect from '../MessagingSelect';
import ParamFedMessageList from '../MessageList/ParamFedMessageList';
import SubjectLink from '../SubjectLink';

const BODY_STYLES ={
  height: '26rem',
  maxWidth: '28rem',
  padding: 0,
  width: '100vw',
};

const MessagesModal = ({ onSelectSubject, selectedSubject = null }) => {
  const { t } = useTranslation('top-bar', { keyPrefix: 'messagesModal' });

  const subjectStore = useSelector((state) => state.data.subjectStore);

  const { hasMessagesCreatePermission } = useMessagesPermissions();

  const [selectingRecipient, setSelectingRecipient] = useState(false);

  const params = useMemo(() => {
    if (selectedSubject) {
      return { subject_id: selectedSubject.id };
    }
  }, [selectedSubject]);

  const onRecipientSelect = (subject) => {
    setSelectingRecipient(false);
    onSelectSubject(subject);
  };

  useEffect(() => {
    // Updating state from this effect is intended.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectingRecipient(false);
  }, [params]);

  return <>
    <Modal.Header style={{ alignItems: 'center', h5: { margin: 0 }, height: '4rem' }}>
      {selectedSubject
        ? <h5 style={{ alignItems: 'center', display: 'flex' }}>
          <SubjectLink subject={selectedSubject}>{calcDisplayNameForSubject(selectedSubject)}</SubjectLink>

          <Button
            onClick={() => onSelectSubject(null)}
            size="sm"
            style={{ fontSize: '0.85rem', marginLeft: '1em' }}
            variant="secondary"
          >
            {t('backToAllMessagesButton')}
          </Button>
        </h5>
        : <h5>{t('messagesHeader')}</h5>}
    </Modal.Header>

    <Modal.Body style={{ display: selectedSubject ? 'none' : 'block', ...BODY_STYLES }}>
      <MessageSummaryList
        onMessageClick={(message) => onSelectSubject(subjectStore?.[extractSubjectFromMessage(message)?.id])}
      />
    </Modal.Body>

    {selectedSubject && <Modal.Body style={BODY_STYLES}>
      <ParamFedMessageList isReverse params={params} senderDetailStyle={SENDER_DETAIL_STYLES.SHORT} />
    </Modal.Body>}

    {!selectingRecipient && <>
      {!selectedSubject && hasMessagesCreatePermission && <Modal.Footer>
        <Button onClick={() => setSelectingRecipient(true)} variant="light">
          <EditIcon /> {t('newMessageButton')}
        </Button>
      </Modal.Footer>}

      {selectedSubject && <Modal.Footer>
        {!selectedSubject.messaging && <strong>{t('noMessagingSubjectText')}</strong>}

        {hasMessagesCreatePermission && <MessageInput subjectId={selectedSubject.id} />}
      </Modal.Footer>}
    </>}

    {selectingRecipient && <Modal.Footer>
      <MessagingSelect onChange={onRecipientSelect} />

      <Button
        onClick={() => setSelectingRecipient(false)}
        size="sm"
        style={{ fontSize: '0.85rem', marginLeft: '1em' }}
        variant="secondary"
      >
        {t('cancelButton')}
      </Button>
    </Modal.Footer>}
  </>;
};

export default memo(MessagesModal);
