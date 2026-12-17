import { memo, useCallback, useId, useState } from 'react';
import Overlay from 'react-bootstrap/Overlay';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowDownSmallIcon } from '../../../../../../common/images/icons/arrow-down-small.svg';

import { EMPTY_VALUE } from '../../../../../../constants';

import SubjectsPopover from './SubjectsPopover';

import * as styles from './styles.module.scss';

const TeamAndTracking = ({ legNumber, trackedSubjects }) => {
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolOverview.overview.legs.teamAndTracking' });

  const popoverId = useId();

  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [toggleButton, setToggleButton] = useState(null);

  const hidePopover = useCallback(() => setIsPopoverOpen(false), []);

  if (trackedSubjects.length === 0) {
    return EMPTY_VALUE;
  }

  return <>
    <button
      aria-controls={isPopoverOpen ? popoverId : undefined}
      aria-expanded={isPopoverOpen}
      aria-haspopup="dialog"
      className={styles.toggleButton}
      onClick={() => setIsPopoverOpen(!isPopoverOpen)}
      ref={setToggleButton}
      title={t('toggleButtonTitle', { number: legNumber })}
      type="button"
    >
      {trackedSubjects.length > 1
        ? t('toggleButtonLabel', {
          extraSubjects: trackedSubjects.length - 1,
          subject: trackedSubjects[0].subject.name,
        })
        : trackedSubjects[0].subject.name}

      <ArrowDownSmallIcon
        aria-hidden="true"
        className={`${styles.toggleButtonIcon} ${isPopoverOpen ? styles.open : ''}`}
      />
    </button>

    <Overlay container={document.body} placement="bottom-start" show={isPopoverOpen} target={toggleButton}>
      <SubjectsPopover
        id={popoverId}
        legNumber={legNumber}
        onClose={hidePopover}
        trackedSubjects={trackedSubjects}
        trigger={toggleButton}
      />
    </Overlay>
  </>;
};

export default memo(TeamAndTracking);
