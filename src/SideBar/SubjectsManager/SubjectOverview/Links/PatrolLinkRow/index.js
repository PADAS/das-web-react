import { memo } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import {
  calcTitleAndSubtitleForPatrol,
  displayStartTimeForPatrol,
  governingPatrolSegment,
  iconIdForPatrolSegment,
} from '../../../../../utils/patrols';
import { TAB_KEYS } from '../../../../../constants';
import usePatrolState from '../../../../../hooks/usePatrolState';

import LinkRow from '../LinkRow';
import SvgIcon from '../../../../../SvgIcon';

const PATROL_LINK_TYPE = 'patrol';

const PatrolLinkRow = ({ patrol }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview.links.patrolLinkRow' });

  const patrolState = usePatrolState(patrol);

  const patrolTypes = useSelector((state) => state.data.patrolTypes);

  const governingSegment = governingPatrolSegment(patrol);
  const title = calcTitleAndSubtitleForPatrol(patrol, patrolTypes).title;

  return <LinkRow
    icon={<SvgIcon
      iconId={governingSegment ? iconIdForPatrolSegment(patrolTypes, governingSegment) : null}
      type="patrols"
    />}
    iconTheme={patrolState.key}
    label={t('teamLeadLabel')}
    linkType={PATROL_LINK_TYPE}
    openButtonLabel={t('openButtonLabel', { title })}
    path={`/${TAB_KEYS.PATROLS}/${patrol.id}`}
    serialNumber={patrol.serial_number}
    serialNumberLabel={t('serialNumberLabel')}
    time={displayStartTimeForPatrol(patrol)}
    title={title}
  />;
};

export default memo(PatrolLinkRow);
