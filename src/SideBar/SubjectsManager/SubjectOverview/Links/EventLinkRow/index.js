import { memo, useContext, useEffect, useState } from 'react';
import MoonLoader from 'react-spinners/MoonLoader';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { fetchEvent } from '../../../../../ducks/events';
import { getIsEventFullyLoaded } from '../../../../../utils/events';
import {
  REPORT_PRIORITY_HIGH,
  REPORT_PRIORITY_LOW,
  REPORT_PRIORITY_MEDIUM,
  TAB_KEYS,
} from '../../../../../constants';
import { TrackerContext } from '../../../../../utils/analytics';
import useReport from '../../../../../hooks/useReport';

import EventIcon from '../../../../../EventIcon';
import LinkRow from '../LinkRow';
import ReportFormSummary from '../../../../../ReportFormSummary';

import * as styles from './styles.module.scss';

const EVENT_LINK_TYPE = 'event';

const ICON_THEME_BY_PRIORITY = {
  [REPORT_PRIORITY_HIGH.value]: 'highPriority',
  [REPORT_PRIORITY_LOW.value]: 'lowPriority',
  [REPORT_PRIORITY_MEDIUM.value]: 'mediumPriority',
};

const LOADING_SPINNER_SIZE = 30;

const EventLinkRow = ({ event }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview.links.eventLinkRow' });

  const { displayPriority, displayTitle } = useReport(event);

  const eventFromEventStore = useSelector((state) => state.data.eventStore[event.id]);

  const tracker = useContext(TrackerContext);

  const [hasBeenOpened, setHasBeenOpened] = useState(false);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const isEventFullyLoaded = getIsEventFullyLoaded(eventFromEventStore);

  const onToggleOpen = () => {
    setHasBeenOpened(true);
    setIsOpen(!isOpen);

    tracker.track(isOpen ? 'Collapse a link of a subject' : 'Expand a link of a subject', EVENT_LINK_TYPE);
  };

  const renderSummary = () => {
    if (isEventFullyLoaded) {
      return <ReportFormSummary report={eventFromEventStore} />;
    }

    if (hasLoadFailed) {
      return <div className={styles.loadError}>
        <p className={styles.loadErrorMessage}>{t('loadErrorMessage')}</p>

        <button className={styles.retryButton} onClick={() => setHasLoadFailed(false)} type="button">
          {t('retryButtonLabel')}
        </button>
      </div>;
    }

    return <div className={styles.loader} role="status">
      <MoonLoader aria-hidden color="var(--er-ui-cta-primary)" size={LOADING_SPINNER_SIZE} />

      <span className="sr-only">{t('loadingLabel', { title: displayTitle })}</span>
    </div>;
  };

  // The list holds only what a row shows, so the summary loads on first open.
  useEffect(() => {
    if (hasBeenOpened && !isEventFullyLoaded && !hasLoadFailed) {
      dispatch(fetchEvent(event.id)).catch(() => setHasLoadFailed(true));
    }
  }, [dispatch, event.id, hasBeenOpened, hasLoadFailed, isEventFullyLoaded]);

  return <LinkRow
    collapseButtonLabel={t(
      isOpen ? 'collapseOpenButtonLabel' : 'collapseClosedButtonLabel',
      { title: displayTitle }
    )}
    icon={<EventIcon color="var(--er-ui-text-primary-text-reversed)" report={event} />}
    iconTheme={ICON_THEME_BY_PRIORITY[displayPriority] ?? 'noPriority'}
    isOpen={isOpen}
    label={t('reportedByLabel')}
    linkType={EVENT_LINK_TYPE}
    onToggleOpen={onToggleOpen}
    openButtonLabel={t('openButtonLabel', { title: displayTitle })}
    path={`/${TAB_KEYS.EVENTS}/${event.id}`}
    serialNumber={event.serial_number}
    serialNumberLabel={t('serialNumberLabel')}
    time={event.time}
    title={displayTitle}
  >
    {renderSummary()}
  </LinkRow>;
};

export default memo(EventLinkRow);
