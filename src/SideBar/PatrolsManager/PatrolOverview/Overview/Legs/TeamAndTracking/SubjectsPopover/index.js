import { useContext, useRef } from 'react';
import Popover from 'react-bootstrap/Popover';
import { useTranslation } from 'react-i18next';

import { ReactComponent as MarkerFeedIcon } from '../../../../../../../common/images/icons/marker-feed.svg';
import { ReactComponent as StarIcon } from '../../../../../../../common/images/icons/star.svg';

import { calcUrlForImage } from '../../../../../../../utils/img';
import { TrackerContext } from '../../../../../../../utils/analytics';
import useJumpToLocation from '../../../../../../../hooks/useJumpToLocation';
import useModalPopover from '../../../../../../../hooks/useModalPopover';

import SubjectLink from '../../../../../../../SubjectLink';
import SvgIcon from '../../../../../../../SvgIcon';

import * as styles from './styles.module.scss';

const JUMP_TO_LOCATION_ZOOM = 17;

const SubjectsPopover = ({ className = '', legNumber, onClose, ref, trackedSubjects, trigger, ...otherProps }) => {
  const { t } = useTranslation('patrols', {
    keyPrefix: 'patrolOverview.overview.legs.teamAndTracking.subjectsPopover',
  });

  const jumpToLocation = useJumpToLocation();

  const tracker = useContext(TrackerContext);

  const listRef = useRef(null);

  const { onKeyDown } = useModalPopover(listRef, trigger, onClose);

  const onJumpToSubjectLocation = (coordinates) => {
    jumpToLocation(coordinates, JUMP_TO_LOCATION_ZOOM);

    tracker.track('Click "jump to tracked subject location" from patrol overview');
  };

  return <Popover
    aria-label={t('popoverLabel', { number: legNumber })}
    className={`${styles.subjectsPopover} ${className}`}
    onKeyDown={onKeyDown}
    ref={ref}
    role="dialog"
    tabIndex={-1}
    {...otherProps}
  >
    <ul className={styles.list} ref={listRef}>
      {trackedSubjects.map((trackedSubject) => <li className={styles.subject} key={trackedSubject.subject.id}>
        {!!trackedSubject.subject.image_url && <span className={styles.subjectIcon}>
          <SvgIcon imageUrl={calcUrlForImage(trackedSubject.subject.image_url)} type="subjects" />
        </span>}

        <SubjectLink subject={trackedSubject.subject}>{trackedSubject.subject.name}</SubjectLink>

        {!!trackedSubject.isTeamLead && <>
          <StarIcon aria-hidden="true" className={styles.teamLeadIcon} />

          <span className="sr-only">{t('teamLeadIndicator')}</span>
        </>}

        {!!trackedSubject.coordinates && <button
          aria-label={t('jumpToLocationButtonLabel', { subject: trackedSubject.subject.name })}
          className={styles.jumpToLocationButton}
          onClick={() => onJumpToSubjectLocation(trackedSubject.coordinates)}
          title={t('jumpToLocationButtonLabel', { subject: trackedSubject.subject.name })}
          type="button"
        >
          <MarkerFeedIcon aria-hidden="true" />
        </button>}
      </li>)}
    </ul>
  </Popover>;
};

export default SubjectsPopover;
