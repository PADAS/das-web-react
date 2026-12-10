import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isCancel } from 'axios';
import omit from 'lodash/omit';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { toast } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import { addEventToPatrol } from '../../../ducks/events';
import buildPatrolStatusUpdate from '../utils/buildPatrolStatusUpdate';
import { calcTitleAndSubtitleForPatrol, getTrackedSubjectsForPatrolSegment } from '../../../utils/patrols';
import { attachPatrolFile, fetchPatrol, updatePatrol } from '../../../ducks/patrols';
import { fetchTracksIfNecessary } from '../../../utils/tracks';
import getPatrolStatusTransition from '../utils/getPatrolStatusTransition';
import { PATROL_OVERVIEW_CATEGORY, TrackerContext, trackEventFactory } from '../../../utils/analytics';
import { selectPatrolRosterFallbackSubjects } from '../../../selectors/patrols';
import { TAB_KEYS as SIDEBAR_TAB_KEYS } from '../../../constants';
import useNavigate from '../../../hooks/useNavigate';
import usePatrolActivityEditing from '../utils/usePatrolActivityEditing';
import usePatrolState from '../../../hooks/usePatrolState';

import Footer from './Footer';
import Header from './Header';
import History from './History';
import { NavigationContext } from '../../../NavigationContextProvider';
import NavigationPromptModal from '../../../NavigationPromptModal';
import Overview from './Overview';
import PatrolOverviewSkeleton from './Skeleton';

import * as styles from './styles.module.scss';

const patrolOverviewTracker = trackEventFactory(PATROL_OVERVIEW_CATEGORY);

const TAB_KEYS = { HISTORY: 'history', OVERVIEW: 'overview' };
const TAB_LABELS = { [TAB_KEYS.HISTORY]: 'History', [TAB_KEYS.OVERVIEW]: 'Overview' };

const PatrolOverviewContent = ({ patrol }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolOverview' });

  const activityEditing = usePatrolActivityEditing(patrol, patrolOverviewTracker);
  const patrolState = usePatrolState(patrol);

  const patrolRosterFallbackSubjects = useSelector((state) => selectPatrolRosterFallbackSubjects(state, patrol));
  const patrolTeamAndTrackingOptions = useSelector((state) => state.data.patrolTeamAndTrackingOptions);
  const patrolTypes = useSelector((state) => state.data.patrolTypes);

  const printableContentRef = useRef(null);

  const [editedState, setEditedState] = useState(null);
  const [editedTitle, setEditedTitle] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [shouldRedirectToFeed, setShouldRedirectToFeed] = useState(false);

  const patrolTitle = calcTitleAndSubtitleForPatrol(patrol, patrolTypes).title;

  const title = editedTitle ?? patrolTitle;

  // A title only changes when the title it shows does.
  const isTitleDirty = editedTitle !== null
    && calcTitleAndSubtitleForPatrol({ ...patrol, title: editedTitle }, patrolTypes).title.trim() !== patrolTitle.trim();

  const state = editedState ?? patrolState;

  const isStateDirty = editedState !== null;

  const patrolUpdates = useMemo(() => ({
    ...(isTitleDirty ? { title: title.trim() } : {}),
    ...(activityEditing.notesUpdate ? { notes: activityEditing.notesUpdate } : {}),
  }), [activityEditing.notesUpdate, isTitleDirty, title]);

  const hasUnsavedChanges = isTitleDirty || isStateDirty || activityEditing.hasStagedChanges;

  const onAddEvent = useCallback(async (saveResults) => {
    const [firstResult] = Array.isArray(saveResults) ? saveResults : [saveResults];

    // The event is already saved: a failed link leaves it out of the patrol,
    // not unreported, so the rest of the flow carries on.
    try {
      await dispatch(addEventToPatrol(firstResult.data.data.id, patrol.id));

      patrolOverviewTracker.track('Link new event to patrol');
    } catch {
      toast.error(t('addEventLinkErrorMessage'));

      patrolOverviewTracker.track('Error linking new event to patrol');
    }
  }, [dispatch, patrol.id, t]);

  const addEventFormProps = useMemo(() => ({
    isPatrolReport: true,
    onSaveSuccess: onAddEvent,
    parentCrumbs: [
      { label: t('header.breadcrumbPatrolsLabel'), to: `/${SIDEBAR_TAB_KEYS.PATROLS}` },
      { label: patrolTitle, to: `/${SIDEBAR_TAB_KEYS.PATROLS}/${patrol.id}` },
    ],
    redirectTo: [{ pathname: `/${SIDEBAR_TAB_KEYS.PATROLS}/${patrol.id}` }],
  }), [onAddEvent, patrol.id, patrolTitle, t]);

  const onChangeState = useCallback((pickedState) => {
    setEditedState(pickedState === patrolState ? null : pickedState);
  }, [patrolState]);

  const savePatrol = useCallback(async () => {
    if (activityEditing.hasUploadsInProgress) {
      patrolOverviewTracker.track('Attachment upload blocked save', 'patrol');

      return false;
    }

    // The status update is built here, and not alongside the other updates,
    // because it stamps the transition with the moment the patrol is saved.
    const statusUpdate = isStateDirty ? buildPatrolStatusUpdate(patrol, state) : null;
    const statusTransition = isStateDirty ? getPatrolStatusTransition(patrolState, state) : null;
    const patrolUpdatesWithStatusUpdate = { ...patrolUpdates, ...statusUpdate };
    const hasUpdates = Object.keys(patrolUpdatesWithStatusUpdate).length > 0;

    const [patrolUpdateResult, ...attachmentResults] = await Promise.allSettled([
      hasUpdates ? dispatch(updatePatrol({ ...patrolUpdatesWithStatusUpdate, id: patrol.id })) : Promise.resolve(),
      ...activityEditing.completedNewAttachments.map(
        (newAttachment) => attachPatrolFile(patrol.id, newAttachment.uploadId)
      ),
    ]);

    const refetchPatrol = dispatch(fetchPatrol(patrol.id)).catch(() => {});

    if (patrolUpdateResult.status === 'fulfilled') {
      // The move is reported once it is saved, since until then the user can
      // still pick another status, pick this one back or discard it.
      if (statusTransition) {
        patrolOverviewTracker.track('Select a status from patrol overview', statusTransition);
      }

      // The patrol update went through. Clear what it saved.
      setEditedState(null);
      setEditedTitle(null);
      activityEditing.onNotesSaved();
    }

    // Whatever was uploaded stops being staged, whether the rest of the save
    // went through or not: the refetched patrol carries it from here on.
    activityEditing.onAttachmentsUploaded(
      activityEditing.completedNewAttachments.filter((_, index) => attachmentResults[index].status === 'fulfilled')
    );

    if (patrolUpdateResult.status === 'rejected') {
      await refetchPatrol;

      toast.error(t('saveErrorMessage'));

      patrolOverviewTracker.track('Error saving patrol from patrol overview');

      console.warn('Error saving patrol: ', patrolUpdateResult.reason);

      return false;
    }

    // The failed file stays staged, so the user stays to save it again.
    const failedAttachmentResult = attachmentResults.find((attachmentResult) => attachmentResult.status === 'rejected');
    if (failedAttachmentResult) {
      toast.error(t('attachmentsSaveErrorMessage'));

      patrolOverviewTracker.track('Attachment attach failed', 'patrol');

      console.warn('Error attaching a file to the patrol: ', failedAttachmentResult.reason);

      return false;
    }

    patrolOverviewTracker.track('Saved patrol from patrol overview');

    return true;
  }, [activityEditing, dispatch, isStateDirty, patrol, patrolState, patrolUpdates, state, t]);

  const onSave = useCallback(async () => {
    patrolOverviewTracker.track('Click the "Save" button in patrol overview');

    setIsSaving(true);

    if (await savePatrol()) {
      setShouldRedirectToFeed(true);
    } else {
      setIsSaving(false);
    }
  }, [savePatrol]);

  // The prompt keeps the user on the page when this answers falsy, so a save
  // that failed leaves them with their edits rather than losing them.
  const onContinueNavigation = useCallback((shouldSave) => {
    if (shouldSave && activityEditing.hasUploadsInProgress) {
      toast.warn(t('uploadsInProgressMessage'));

      patrolOverviewTracker.track('Attachment upload blocked save', 'patrol');

      return false;
    }

    if (shouldSave) {
      patrolOverviewTracker.track('Save unsaved changes and navigate away from patrol overview');

      return savePatrol();
    }

    patrolOverviewTracker.track('Discard unsaved changes and navigate away from patrol overview');

    return true;
  }, [activityEditing.hasUploadsInProgress, savePatrol, t]);

  useEffect(() => {
    patrol.patrol_segments.forEach((segment) => {
      const trackedSubjectIds = getTrackedSubjectsForPatrolSegment(
        segment,
        patrolTeamAndTrackingOptions,
        patrolRosterFallbackSubjects
      ).map((trackedSubject) => trackedSubject.id);

      if (trackedSubjectIds.length > 0) {
        fetchTracksIfNecessary(
          trackedSubjectIds,
          {
            optionalDateBoundaries: {
              since: segment.time_range?.start_time,
              until: segment.time_range?.end_time,
            },
          },
        );
      }
    });
  }, [patrol, patrolRosterFallbackSubjects, patrolTeamAndTrackingOptions]);

  useEffect(() => {
    // Navigating from an effect instead of the save method to make sure the
    // navigation blocker is freed after the patrol is saved.
    if (shouldRedirectToFeed) {
      navigate(`/${SIDEBAR_TAB_KEYS.PATROLS}`);
    }
  }, [navigate, shouldRedirectToFeed]);

  return <TrackerContext.Provider value={patrolOverviewTracker}>
    <NavigationPromptModal onContinue={onContinueNavigation} when={hasUnsavedChanges && !isSaving} />

    <div className={styles.patrolOverview} ref={printableContentRef}>
      <Header
        isStateDirty={isStateDirty}
        isTitleDirty={isTitleDirty}
        onChangeState={onChangeState}
        onChangeTitle={setEditedTitle}
        patrol={patrol}
        patrolState={patrolState}
        printableContentRef={printableContentRef}
        state={state}
        title={title}
      />

      <div className={styles.tabsContainer}>
        <Tabs
          aria-label={t('tabsLabel')}
          className={styles.tabs}
          defaultActiveKey={TAB_KEYS.OVERVIEW}
          onSelect={(key) => patrolOverviewTracker.track('Click a tab in patrol overview', TAB_LABELS[key])}
          variant="underline"
        >
          <Tab
            as="section"
            className={styles.tab}
            data-testid="patrolOverview-overviewTab"
            eventKey={TAB_KEYS.OVERVIEW}
            title={t('overviewTabTitle')}
          >
            <Overview
              attachments={activityEditing.patrolAttachments}
              existingNotes={activityEditing.editedNotes}
              newAttachments={activityEditing.newAttachments}
              newNotes={activityEditing.newNotes}
              onCancelNote={activityEditing.onCancelNote}
              onChangeNote={activityEditing.onChangeNote}
              onDeleteAttachment={activityEditing.onDeleteAttachment}
              onDeleteNote={activityEditing.onDeleteNote}
              onDoneNote={activityEditing.onDoneNote}
              patrol={patrol}
              patrolState={patrolState}
            />
          </Tab>

          <Tab
            as="section"
            className={styles.tab}
            data-testid="patrolOverview-historyTab"
            eventKey={TAB_KEYS.HISTORY}
            title={t('historyTabTitle')}
          >
            <History patrol={patrol} />
          </Tab>
        </Tabs>
      </div>

      <Footer
        addEventFormProps={addEventFormProps}
        disableAddNoteButton={activityEditing.isAddNoteDisabled}
        disableSaveButton={!hasUnsavedChanges || activityEditing.hasUploadsInProgress}
        isSaving={isSaving}
        onAddAttachments={activityEditing.onAddAttachments}
        onAddNote={activityEditing.onAddNote}
        onSave={onSave}
      />
    </div>
  </TrackerContext.Provider>;
};

const PatrolOverview = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { patrolId } = useParams();

  const patrol = useSelector((state) => state.data.patrolStore[patrolId]);

  const { navigationData, setNavigationData } = useContext(NavigationContext);

  const isMountedRef = useRef(true);
  const requestedPatrolIdRef = useRef(null);

  // Whoever navigated here may have just fetched the patrol, which holds for
  // this navigation only, so Back or Forward to it later fetches it again.
  const isPatrolFetched = !!patrol && navigationData?.fetchedPatrolId === patrolId;

  const [loadedPatrolId, setLoadedPatrolId] = useState(isPatrolFetched ? patrolId : null);

  if (isPatrolFetched && loadedPatrolId !== patrolId) setLoadedPatrolId(patrolId);

  const isLoadingPatrol = loadedPatrolId !== patrolId;

  useEffect(() => () => {
    isMountedRef.current = false;
  }, []);

  // A request for a patrol left before it loaded neither shows nor redirects.
  useEffect(() => {
    if (isPatrolFetched) setNavigationData(omit(navigationData, 'fetchedPatrolId'));

    if (patrolId && requestedPatrolIdRef.current !== patrolId) {
      requestedPatrolIdRef.current = patrolId;

      if (!isPatrolFetched) {
        dispatch(fetchPatrol(patrolId))
          .then(() => {
            if (requestedPatrolIdRef.current === patrolId) setLoadedPatrolId(patrolId);
          })
          .catch((error) => {
            // A cancelled request means the session is ending, so it only
            // redirects an overview still mounted.
            if (isMountedRef.current && requestedPatrolIdRef.current === patrolId && !isCancel(error)) {
              navigate(`/${SIDEBAR_TAB_KEYS.PATROLS}`, { replace: true });
            }
          });
      }
    }
  }, [dispatch, isPatrolFetched, navigate, navigationData, patrolId, setNavigationData]);

  return isLoadingPatrol || !patrol
    ? <PatrolOverviewSkeleton />
    : <PatrolOverviewContent patrol={patrol} />;
};

export default PatrolOverview;
