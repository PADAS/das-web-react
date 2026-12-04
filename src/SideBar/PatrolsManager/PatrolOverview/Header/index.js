import { memo, useContext, useId, useMemo } from 'react';
import { toast } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ClipIcon } from '../../../../common/images/icons/link.svg';
import { ReactComponent as DownloadArrowIcon } from '../../../../common/images/icons/download-arrow.svg';
import { ReactComponent as FitScreenIcon } from '../../../../common/images/icons/fit-screen.svg';
import { ReactComponent as MarkerFeedIcon } from '../../../../common/images/icons/marker-feed.svg';
import { ReactComponent as PrinterIcon } from '../../../../common/images/icons/printer-outline.svg';
import { ReactComponent as TrackIcon } from '../../../../common/images/icons/tracks_off.svg';

import { basePrintingStyles } from '../../../../utils/styles';
import {
  calcTitleAndSubtitleForPatrol,
  displayNameForPatrolSegment,
  getBoundsForPatrol,
  getIsMobilePatrol,
  getPatrolLocationCoordinates,
  governingPatrolSegment,
  iconIdForPatrolSegment,
  patrolHasTrackData,
} from '../../../../utils/patrols';
import { DAS_HOST, SIDEBAR_PANEL_TITLE_ID, TAB_KEYS } from '../../../../constants';
import { downloadJsonAsFile } from '../../../../utils/download';
import { selectPatrolTrackData } from '../../../../selectors/patrols';
import { togglePatrolTrackState } from '../../../../ducks/patrols';
import { TrackerContext } from '../../../../utils/analytics';
import useJumpToLocation from '../../../../hooks/useJumpToLocation';
import { usePatrolsPermissions } from '../../../../hooks/usePermissions';

import DetailViewHeader from '../../../DetailViewHeader';
import KebabMenu from '../../../../KebabMenu';
import StatusSelect from './StatusSelect';
import SvgIcon from '../../../../SvgIcon';
import TitleInput from '../../../TitleInput';

import * as styles from './styles.module.scss';

const COPY_LINK_TOAST_AUTOCLOSE = 2000;

const Header = ({
  isStateDirty,
  isTitleDirty,
  onChangeState,
  onChangeTitle,
  patrol,
  patrolState,
  printableContentRef,
  state,
  title,
}) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolOverview.header' });
  const { t: tHeader } = useTranslation('patrols', { keyPrefix: 'header' });

  const tracker = useContext(TrackerContext);

  const headingId = useId();

  const { hasPatrolsUpdatePermission } = usePatrolsPermissions();
  const jumpToLocation = useJumpToLocation();

  const governingSegment = governingPatrolSegment(patrol);

  const patrolTrackData = useSelector((state) => selectPatrolTrackData(state, patrol));
  const patrolTrackState = useSelector((state) => state.view.patrolTrackState);
  const patrolTypes = useSelector((state) => state.data.patrolTypes);

  // Read from the title being edited, so the breadcrumb and type follow it.
  const titles = calcTitleAndSubtitleForPatrol({ ...patrol, title }, patrolTypes);

  const crumbs = [{ label: t('breadcrumbPatrolsLabel'), to: `/${TAB_KEYS.PATROLS}` }, { label: titles.title }];

  const patrolIconId = governingSegment ? iconIdForPatrolSegment(patrolTypes, governingSegment) : null;
  const patrolTypeName = governingSegment
    ? displayNameForPatrolSegment(patrolTypes, governingSegment)
    : null;

  const isPatrolTrackPinned = patrolTrackState.pinned.includes(patrol.id);
  const isPatrolTrackVisible = !isPatrolTrackPinned && patrolTrackState.visible.includes(patrol.id);

  const trackToggleState = isPatrolTrackPinned ? 'pinned' : isPatrolTrackVisible ? 'visible' : 'hidden';
  const nextTrackToggleStateIfToggled = isPatrolTrackPinned ? 'hidden' : isPatrolTrackVisible ? 'pinned' : 'visible';

  const hasTrack = patrolHasTrackData(patrolTrackData);

  const jumpToLocationCoordinates = getPatrolLocationCoordinates(patrolTrackData);

  const shownTrack = patrolTrackData.trackData?.track ?? null;

  const patrolBounds = useMemo(() => getBoundsForPatrol(patrol, patrolTrackData), [patrol, patrolTrackData]);

  const onToggleTrack = () => {
    dispatch(togglePatrolTrackState(patrol.id));

    tracker.track('Toggle track from patrol overview', nextTrackToggleStateIfToggled);
  };

  const onJumpToLocation = () => {
    jumpToLocation(jumpToLocationCoordinates);

    tracker.track('Click "jump to location" from patrol overview');
  };

  const onFitToBounds = () => {
    jumpToLocation([[patrolBounds[0], patrolBounds[1]], [patrolBounds[2], patrolBounds[3]]], undefined, { maxZoom: 17 });

    tracker.track('Click "fit to bounds" from patrol overview');
  };

  const onCopyLink = async () => {
    try {
      await window.navigator.clipboard.writeText(`${DAS_HOST}/patrols/${patrol.id}`);

      toast.info(t('copyLinkMessage'), { autoClose: COPY_LINK_TOAST_AUTOCLOSE, hideProgressBar: true });

      tracker.track('Copy patrol link from patrol overview');
    } catch (error) {
      console.warn('Error copying patrol link to clipboard: ', error);
    }
  };

  const onPrint = useReactToPrint({
    contentRef: printableContentRef,
    documentTitle: `${patrol.serial_number ?? ''} ${titles.title}`.trim(),
    pageStyle: basePrintingStyles,
  });

  const onDownloadTrack = () => {
    downloadJsonAsFile(shownTrack, `Patrol_${patrol.serial_number}.geojson`);

    tracker.track('Download patrol track from patrol overview');
  };

  const renderActions = () => <>
    <div className={styles.desktopActions}>
      <button
        aria-label={t(`toggleTrackButtonLabel.${trackToggleState}`)}
        aria-pressed={isPatrolTrackPinned ? 'true' : isPatrolTrackVisible ? 'mixed' : 'false'}
        className={`${styles.iconButton} ${styles.toggleTrackButton} ${
          isPatrolTrackPinned ? styles.pinned : isPatrolTrackVisible ? styles.visible : ''
        }`}
        disabled={!hasTrack}
        onClick={onToggleTrack}
        title={t(`toggleTrackButtonLabel.${trackToggleState}`)}
        type="button"
      >
        <TrackIcon aria-hidden="true" />
      </button>

      <button
        aria-label={t('jumpToLocationButtonLabel')}
        className={styles.iconButton}
        disabled={!jumpToLocationCoordinates}
        onClick={onJumpToLocation}
        title={t('jumpToLocationButtonLabel')}
        type="button"
      >
        <MarkerFeedIcon aria-hidden="true" />
      </button>

      <button
        aria-label={t('fitToBoundsButtonLabel')}
        className={styles.iconButton}
        disabled={!patrolBounds}
        onClick={onFitToBounds}
        title={t('fitToBoundsButtonLabel')}
        type="button"
      >
        <FitScreenIcon aria-hidden="true" />
      </button>
    </div>

    <KebabMenu
      align="end"
      aria-label={t('moreOptionsButtonLabel')}
      title={t('moreOptionsButtonLabel')}
      >
      <KebabMenu.Option
        className={styles.mobileOnlyOption}
        disabled={!hasTrack}
        onClick={onToggleTrack}
      >
        <TrackIcon aria-hidden="true" />

        {t(`toggleTrackButtonLabel.${trackToggleState}`)}
      </KebabMenu.Option>

      <KebabMenu.Option
        className={styles.mobileOnlyOption}
        disabled={!jumpToLocationCoordinates}
        onClick={onJumpToLocation}
      >
        <MarkerFeedIcon aria-hidden="true" />

        {t('jumpToLocationButtonLabel')}
      </KebabMenu.Option>

      <KebabMenu.Option
        className={styles.mobileOnlyOption}
        disabled={!patrolBounds}
        onClick={onFitToBounds}
      >
        <FitScreenIcon aria-hidden="true" />

        {t('fitToBoundsButtonLabel')}
      </KebabMenu.Option>

      <KebabMenu.Divider className={styles.mobileOnlyOption} />

      <KebabMenu.Option onClick={onCopyLink}>
        <ClipIcon aria-hidden="true" />

        {t('copyLinkOption')}
      </KebabMenu.Option>

      <KebabMenu.Option onClick={onPrint}>
        <PrinterIcon aria-hidden="true" />

        {t('printOption')}
      </KebabMenu.Option>

      <KebabMenu.Option disabled={!shownTrack} onClick={onDownloadTrack}>
        <DownloadArrowIcon aria-hidden="true" />

        {t('downloadTrackOption')}
      </KebabMenu.Option>
    </KebabMenu>
  </>;

  const renderTitleBar = () => <>
    <h2 className="sr-only" id={headingId}>{titles.title}</h2>

    <div
      aria-labelledby={headingId}
      className={styles.titleBarMain}
      id={SIDEBAR_PANEL_TITLE_ID}
      role="group"
      tabIndex={-1}
    >
      <div className={`${styles.icon} ${styles[state.key]}`} data-testid="patrolOverviewHeader-icon">
        <SvgIcon iconId={patrolIconId} title={patrolTypeName} type="patrols" />
      </div>

      <p className={styles.serialNumber}>{patrol.serial_number}</p>

      <div className={styles.titleStack}>
        <TitleInput
          aria-label={t('titleInputLabel')}
          data-testid="patrolOverview-title"
          isDirty={isTitleDirty}
          isReadOnly={!hasPatrolsUpdatePermission}
          onChange={onChangeTitle}
          value={title}
        />

        {!!titles.subtitle && <p className={styles.subtitle}>{titles.subtitle}</p>}
      </div>
    </div>

    <div className={styles.pills}>
      {getIsMobilePatrol(patrol) && <span className={styles.provenancePill}>{t('mobileProvenancePill')}</span>}

      <StatusSelect
        isDirty={isStateDirty}
        onSelect={onChangeState}
        patrol={patrol}
        patrolState={patrolState}
        state={state}
      />
    </div>
  </>;

  return <DetailViewHeader
    breadcrumbLabel={tHeader('breadcrumbNavLabel')}
    crumbs={crumbs}
    renderActions={renderActions}
    renderTitleBar={renderTitleBar}
  />;
};

export default memo(Header);
