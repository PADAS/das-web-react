import { useContext } from 'react';
import Collapse from 'react-bootstrap/Collapse';

import { ReactComponent as ArrowDownSimpleIcon } from '../../../../../common/images/icons/arrow-down-simple.svg';
import { ReactComponent as ArrowIntoIcon } from '../../../../../common/images/icons/arrow-into.svg';
import { ReactComponent as ArrowUpSimpleIcon } from '../../../../../common/images/icons/arrow-up-simple.svg';

import { EMPTY_VALUE } from '../../../../../constants';
import { format, STANDARD_DATE_FORMAT } from '../../../../../utils/datetime';
import { TrackerContext } from '../../../../../utils/analytics';

import Link from '../../../../../Link';

import * as activitySectionStyles from '../../../../../DetailViewComponents/ActivitySection/styles.module.scss';
import * as styles from './styles.module.scss';

const LinkRow = ({
  children = null,
  collapseButtonLabel = null,
  icon,
  iconTheme,
  isOpen = false,
  label,
  linkType,
  onToggleOpen,
  openButtonLabel,
  path,
  serialNumber = null,
  serialNumberLabel,
  time = null,
  title,
}) => {
  const tracker = useContext(TrackerContext);

  const date = time ? new Date(time) : null;
  const isCollapsible = !!onToggleOpen;

  const onClickCollapseToggleButton = (event) => {
    event.stopPropagation();

    onToggleOpen();
  };

  return <li className={activitySectionStyles.listItem}>
    <div
      className={`${activitySectionStyles.itemRow} ${isCollapsible ? activitySectionStyles.collapseRow : ''}`}
      onClick={onToggleOpen}
    >
      <div aria-hidden="true" className={`${activitySectionStyles.itemIcon} ${styles.icon} ${styles[iconTheme]}`}>
        {icon}
      </div>

      <div className={activitySectionStyles.itemDetails}>
        <div className={styles.titleGroup}>
          {!!serialNumber && <span className={styles.serialNumber}>
            <span className="sr-only">{serialNumberLabel} </span>

            {serialNumber}
          </span>}

          <p className={activitySectionStyles.itemTitle}>{title}</p>
        </div>

        <div className={styles.metaGroup}>
          <span className={`${activitySectionStyles.itemMeta} ${styles.label}`}>{label}</span>

          {date
            ? <time className={activitySectionStyles.itemDate} dateTime={date.toISOString()}>
              {format(date, STANDARD_DATE_FORMAT)}
            </time>
            : <span className={activitySectionStyles.itemDate}>{EMPTY_VALUE}</span>}
        </div>
      </div>

      <div className={activitySectionStyles.itemActionButtonContainer} onClick={(event) => event.stopPropagation()}>
        <Link
          aria-label={openButtonLabel}
          className={`${activitySectionStyles.actionButton} ${styles.openButton}`}
          onClick={() => tracker.track('Open a link of a subject', linkType)}
          title={openButtonLabel}
          to={path}
        >
          <ArrowIntoIcon aria-hidden="true" />
        </Link>
      </div>

      {/* A row that cannot expand keeps the space, so the rows stay aligned. */}
      <div className={activitySectionStyles.itemActionButtonContainer}>
        {isCollapsible && <button
          aria-expanded={isOpen}
          aria-label={collapseButtonLabel}
          className={`${activitySectionStyles.actionButton} ${activitySectionStyles.collapseToggleButton}`}
          onClick={onClickCollapseToggleButton}
          title={collapseButtonLabel}
          type="button"
        >
          {isOpen ? <ArrowUpSimpleIcon aria-hidden="true" /> : <ArrowDownSimpleIcon aria-hidden="true" />}
        </button>}
      </div>
    </div>

    {isCollapsible && <Collapse className={activitySectionStyles.collapse} in={isOpen} mountOnEnter unmountOnExit>
      <div>
        <div className={activitySectionStyles.collapseContent}>{children}</div>
      </div>
    </Collapse>}
  </li>;
};

export default LinkRow;
