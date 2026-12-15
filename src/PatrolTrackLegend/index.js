import { memo, useMemo } from 'react';
import { formatDistance, formatDistanceToNow } from 'date-fns';
import omit from 'lodash/omit';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as PatrolIcon } from '../common/images/icons/patrol.svg';

import { calcTitleAndSubtitleForPatrol, iconTypeForPatrol } from '../utils/patrols';
import { calcUrlForImage } from '../utils/img';
import { formatDistanceInKilometers } from '../utils/distance';
import { getCurrentLocale } from '../utils/datetime';
import { selectPatrolsWithTracksData } from '../selectors/patrols';
import { selectTrackTimeEnvelope } from '../selectors/tracks';
import { SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../constants';
import { togglePatrolTrackedSubjectState, updatePatrolTrackState } from '../ducks/patrols';
import { usePatrolsPermissions } from '../hooks/usePermissions';

import Link from '../Link';
import SubjectLink from '../SubjectLink';
import SvgIcon from '../SvgIcon';
import TrackLegend from '../TrackLegend';

import * as styles from './styles.module.scss';

const PatrolTrackLegend = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('tracks', { keyPrefix: 'patrolTrackLegend' });
  const { t: tUtils } = useTranslation('utils');

  const { hasPatrolsReadPermission } = usePatrolsPermissions();

  const patrolManagementEnabled = useSelector(
    (state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]
  );
  const patrolsWithTrackData = useSelector(selectPatrolsWithTracksData);
  const patrolTrackState = useSelector((state) => state.view.patrolTrackState);
  const patrolTypes = useSelector((state) => state.data.patrolTypes);
  const trackTimeEnvelope = useSelector(selectTrackTimeEnvelope);

  const canReadPatrols = patrolManagementEnabled && hasPatrolsReadPermission;

  const description = useMemo(() => {
    const trackTimeEnvelopeFormatted = trackTimeEnvelope.until
      ? formatDistance(
        new Date(trackTimeEnvelope.from),
        new Date(trackTimeEnvelope.until),
        { locale: getCurrentLocale() }
      )
      : formatDistanceToNow(new Date(trackTimeEnvelope.from), { locale: getCurrentLocale() });

    // A patrol whose distance is unknown would leave the total short of it.
    return patrolsWithTrackData.some((patrolData) => patrolData.distance === null)
      ? t('trackTimeDescription', { trackTime: trackTimeEnvelopeFormatted })
      : t('description', {
        distance: formatDistanceInKilometers(
          tUtils,
          patrolsWithTrackData.reduce((distance, patrolData) => distance + patrolData.distance, 0)
        ),
        trackTime: trackTimeEnvelopeFormatted,
      });
  }, [patrolsWithTrackData, t, trackTimeEnvelope.from, trackTimeEnvelope.until, tUtils]);

  // One row per tracked patrol, listing the subjects whose tracks make it up.
  const items = useMemo(() => patrolsWithTrackData.map((patrolData) => {
    const patrolTitle = calcTitleAndSubtitleForPatrol(patrolData.patrol, patrolTypes).title;

    return {
      children: patrolData.subjectsTrackData.map((subjectTrackData) => ({
        description: subjectTrackData.distance === null
          ? ''
          : formatDistanceInKilometers(tUtils, subjectTrackData.distance),
        icon: !!subjectTrackData.subject.image_url && <SvgIcon
          className={styles.subjectIcon}
          imageUrl={calcUrlForImage(subjectTrackData.subject.image_url)}
          title={t('subjectIcon', { subject: subjectTrackData.subject.name })}
          type="subjects"
        />,
        id: subjectTrackData.subject.id,
        isHidden: subjectTrackData.isHidden,
        title: subjectTrackData.subject.name,
        titleElement: <SubjectLink subject={subjectTrackData.subject}>{subjectTrackData.subject.name}</SubjectLink>,
        trackColor: subjectTrackData.trackData?.track?.features?.[0]?.properties?.stroke ?? '',
      })),
      description: patrolData.distance === null ? '' : formatDistanceInKilometers(tUtils, patrolData.distance),
      icon: <SvgIcon
        className={styles.itemIcon}
        iconId={iconTypeForPatrol(patrolData.patrol)}
        title={t('icon', { patrolTitle })}
        type="patrols"
      />,
      id: patrolData.patrol.id,
      title: t('itemTitle', { patrolTitle }),
      titleElement: canReadPatrols
        ? <Link className={styles.patrolLink} to={`/${TAB_KEYS.PATROLS}/${patrolData.patrol.id}`}>
          {t('itemTitle', { patrolTitle })}
        </Link>
        : null,
    };
  }), [canReadPatrols, patrolTypes, patrolsWithTrackData, t, tUtils]);

  return <TrackLegend
    description={description}
    items={items}
    itemsIcon={<PatrolIcon className={styles.itemsIcon} />}
    itemsName={t('trackLegendItemsName')}
    onClearItemTracks={(patrolId) => dispatch(updatePatrolTrackState({
      // A track the user turns off starts over the next time it comes back.
      hiddenSubjects: omit(patrolTrackState.hiddenSubjects, patrolId),
      pinned: patrolTrackState.pinned.filter((pinnedPatrolTracksId) => pinnedPatrolTracksId !== patrolId),
      visible: patrolTrackState.visible.filter((visiblePatrolTracksId) => visiblePatrolTracksId !== patrolId),
    }))}
    onClickClearTracks={() => dispatch(updatePatrolTrackState({ hiddenSubjects: {}, pinned: [], visible: [] }))}
    onToggleItemChildTracks={(patrolId, subjectId) => dispatch(togglePatrolTrackedSubjectState(patrolId, subjectId))}
  />;
};

export default memo(PatrolTrackLegend);
