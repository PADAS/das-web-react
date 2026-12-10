import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import debounce from 'lodash/debounce';
import pick from 'lodash/pick';
import { toast } from 'react-toastify';
import { shallowEqual, useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

import { ReactComponent as BulletListIcon } from '../../../../common/images/icons/bullet-list.svg';
import { ReactComponent as HistoryIcon } from '../../../../common/images/icons/history.svg';
import { ReactComponent as LinkIcon } from '../../../../common/images/icons/link.svg';
import { ReactComponent as PencilWritingIcon } from '../../../../common/images/icons/pencil-writing.svg';

import * as activitySectionStyles from '../../../../DetailViewComponents/ActivitySection/styles.module.scss';
import { addEventToIncident, attachEventFile, createEvent, fetchEvent, setEventState } from '../../../../ducks/events';
import { areCardsEquals as areNotesEqual } from '../../../../DetailViewComponents/utils';
import { calcTitleAndSubtitle } from '../../../../utils/titles';
import { clearUserContent, removeFile, uploadFile } from '../../../../ducks/user-content';
import { convertFileListToArray, filterDuplicateUploadFilenames } from '../../../../utils/file';
import {
  createNewIncidentCollection,
  createNewReportForEventType,
  eventBelongsToCollection,
  formValidator,
  setOriginalTextToEventNotes,
} from '../../../../utils/events';
import { executeSaveActions, generateSaveActionsForReportLikeObject } from '../../../../utils/save';
import { generateErrorMessageForRequest } from '../../../../utils/request';
import { extractObjectDifference } from '../../../../utils/objects';
import { fetchEventTypeSchema } from '../../../../ducks/event-schemas';
import { fetchPatrol } from '../../../../ducks/patrols';
import normalizeChoiceListValues from '../../../../utils/form-schemas/normalizeChoiceListValues';
import { selectEventLinkPermissions } from '../../../../selectors/event-links';
import { selectEventSchema } from '../../../../selectors/event-schemas';
import { selectEventTypeById, selectEventTypeByValue } from '../../../../selectors/event-types';
import { selectUploadStatesByIds } from '../../../../selectors/user-content';
import { setLocallyEditedEvent, unsetLocallyEditedEvent } from '../../../../ducks/locally-edited-event';
import { SidebarScrollContext } from '../../../../SidebarScrollContext';
import { EVENT_LINK_TARGET_TYPES, TAB_KEYS } from '../../../../constants';
import { TrackerContext } from '../../../../utils/analytics';
import transformSchemaToFormElements from '../../../../utils/form-schemas/transformSchemaToFormElements';
import useEventLinking from '../../../../hooks/useEventLinking';
import useNavigate from '../../../../hooks/useNavigate';
import useReport from '../../../../hooks/useReport';
import { uuid } from '../../../../utils/string';

import ActivitySection from '../../../../DetailViewComponents/ActivitySection';
import DelayedUnmount from '../../../../DelayedUnmount';
import DetailsSection from '../DetailsSection';
import ErrorMessages from '../../../../ErrorMessages';
import Footer from '../Footer';
import Header from '../Header';
import HistorySection from '../../../../DetailViewComponents/HistorySection';
import LinkEventModal from '../../../../LinkEventModal';
import LinksSection from '../LinksSection';
import NavigationPromptModal from '../../../../NavigationPromptModal';
import QuickLinks from '../../../../QuickLinks';

import * as styles from './styles.module.scss';

const CLEAR_ERRORS_TIMEOUT = 7000;
const FETCH_EVENT_DEBOUNCE_TIME = 300;
const QUICK_LINKS_SCROLL_TOP_OFFSET = 20;
const EVENT_DETAILS_KEY = 'event_details';
// Links and history change outside the form, so they are read from the store.
const EVENT_STORE_FIELDS = ['contains', 'is_contained_in', 'is_linked_to', 'patrol_segments', 'patrols', 'updates'];
const EVENT_UPDATEABLE_FIELDS = [
  'event_details',
  'geometry',
  'location',
  'notes',
  'priority',
  'reported_by',
  'state',
  'time',
  'title',
];

const calculateFormattedReportDiffs = (reportForm, originalReport) => {
  const reportDifferences = extractObjectDifference(reportForm, originalReport);

  return Object.entries(reportDifferences).reduce((accumulator, [key, value]) => {
    const entries = Object.entries(value ?? {});

    if (!entries.length && key === EVENT_DETAILS_KEY) {
      accumulator.push([key, { tmpValue: value }]);
    } else if (EVENT_UPDATEABLE_FIELDS.includes(key)) {
      accumulator.push([key, value]);
    }
    return accumulator;
  }, []);
};

const isEmptyFieldValue = (value) => value === undefined
  || value === null
  || value === ''
  || (Array.isArray(value) && value.length === 0);

// A field only changes when it holds something the saved event did not: an
// emptied empty field or a default rjsf filled in is still what was saved.
const calculateSchemaFieldsChanges = (reportField, reportSchemaProps, originalReport) => Object.entries(reportField)
  .reduce((accumulator, [reportFieldKey, reportFieldValue]) => {
    const savedValue = originalReport.event_details?.[reportFieldKey];
    const schemaProp = reportSchemaProps?.[reportFieldKey];
    const isStillEmpty = isEmptyFieldValue(reportFieldValue) && isEmptyFieldValue(savedValue);
    // rjsf fills a default only into a missing value or an emptied choice.
    const isAutoFilledDefault = reportFieldValue === schemaProp?.default
      && (savedValue === undefined || (savedValue === '' && !!schemaProp?.enum));

    return isStillEmpty || isAutoFilledDefault ? accumulator : { ...accumulator, [reportFieldKey]: reportFieldValue };
  }, {});

const generateErrorListForApiResponseDetails = (response, t) => {
  try {
    const { response: { data: { status: { detail: details } } } } = response;
    return Object.entries(JSON.parse(details.replace(/'/g, '"')))
      .reduce((accumulator, [key, value]) =>
        [{ label: key, message: value }, ...accumulator],
      []);
  } catch {
    const label = (response != null && generateErrorMessageForRequest(response))
      || t('reportDetailView.unknownErrorLabel');
    const message = response?.response?.data?.status?.message;
    return [{ label, message }];
  }
};

// A section unmounts once its last item is gone, so focus moves on to the next.
const focusFirstShownHeading = (headingRefs) => headingRefs.find((headingRef) => headingRef.current)?.current.focus();

const ReportDetailView = ({
  className = '',
  formProps = {},
  isAddedReport = false,
  isBehindAddedEvent = false,
  isNewReport,
  newReportTypeId = null,
  onAddReport = null,
  onBack = null,
  onSaveAddedReport: onSaveAddedReportCallback = null,
  reportData = null,
  reportId,
  hidePriority = false,
  hideReportedBy = false,
  isCommunity = false,
  communityInputValue = null,
}) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation('reports', { keyPrefix: 'reportManager' });
  const { t: tDetailsView } = useTranslation('details-view', { keyPrefix: 'reportDetailView' });
  const { t: tHeader } = useTranslation('reports', { keyPrefix: 'eventsManager.eventOverview.header' });

  const eventLinking = useEventLinking();

  const reportTracker = useContext(TrackerContext);
  const { setScrollPosition } = useContext(SidebarScrollContext);

  const eventStore = useSelector((state) => state.data.eventStore);
  const eventType = useSelector((state) => {
    if (isNewReport) {
      return selectEventTypeById(state, newReportTypeId);
    } else {
      const eventTypeValue = state.data.eventStore[reportId].event_type;
      return selectEventTypeByValue(state, eventTypeValue);
    }
  });
  const linkModalEventPermissions = useSelector(
    (state) => selectEventLinkPermissions(state, eventLinking.linkModalEvent)
  );
  const patrolStore = useSelector((state) => state.data.patrolStore);

  const activityHeadingRef = useRef(null);
  const historyHeadingRef = useRef(null);
  const linksHeadingRef = useRef(null);
  const newAttachmentRef = useRef(null);
  const newNoteRef = useRef(null);
  const printableContentRef = useRef(null);
  const submitFormButtonRef = useRef(null);
  const uploadOwnerIdRef = useRef(uuid());

  const newReport = useMemo(
    () => eventType ? createNewReportForEventType(eventType, reportData) : null,
    [eventType, reportData]
  );

  const eventFromStore = eventStore[reportId];
  // A blank saved title reads as no title, so the header falls back to the type
  // without the form counting that as a change.
  const reportFromStore = useMemo(() => setOriginalTextToEventNotes(eventFromStore && !eventFromStore.title?.trim()
    ? { ...eventFromStore, title: null }
    : eventFromStore), [eventFromStore]);

  const [attachmentsToAdd, setAttachmentsToAdd] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [notesToAdd, setNotesToAdd] = useState([]);
  const [redirectTo, setRedirectTo] = useState(null);
  const [reportForm, setReportForm] = useState(isNewReport ? newReport : reportFromStore);
  const [saveError, setSaveError] = useState(null);

  const attachmentToAddUploadIds = useMemo(
    () => attachmentsToAdd.map((attachmentToAdd) => attachmentToAdd.uploadId),
    [attachmentsToAdd]
  );

  // Progress changes on every chunk, and this view needs only the statuses.
  const attachmentToAddUploadStatuses = useSelector(
    (state) => Object.fromEntries(Object.entries(selectUploadStatesByIds(state, attachmentToAddUploadIds))
      .map(([uploadId, upload]) => [uploadId, upload.status])),
    shallowEqual
  );

  const { displayTitle, eventTypeTitle } = useReport(reportForm);

  const reportWithStoreFields = useMemo(
    () => isNewReport ? reportForm : { ...reportForm, ...pick(eventFromStore, EVENT_STORE_FIELDS) },
    [eventFromStore, isNewReport, reportForm]
  );

  const eventSchema = useSelector((state) => reportForm
    ? selectEventSchema(state, reportForm.event_type, reportForm.id)
    : null);

  const formElements = useMemo(
    () => eventType?.version === 2 && eventSchema?.json && !eventSchema?.error
      ? transformSchemaToFormElements(eventSchema)
      : null,
    [eventSchema, eventType?.version]
  );

  const {
    onCancelAddedReport,
    onSaveError: onSaveErrorCallback,
    onSaveSuccess: onSaveSuccessCallback,
    redirectTo: redirectToFromFormProps,
    relationshipButtonDisabled,
  } = formProps || {};

  const originalReport = isNewReport ? newReport : reportFromStore;
  const isCollection = !!reportForm?.is_collection;
  const isCollectionChild = eventBelongsToCollection(reportWithStoreFields);
  const isPatrolAddedReport = formProps && Object.hasOwn(formProps, 'isPatrolReport') && formProps.isPatrolReport;

  const parentCrumbs = useMemo(
    () => formProps?.parentCrumbs ?? [{ label: tHeader('breadcrumbEventsLabel'), to: `/${TAB_KEYS.EVENTS}` }],
    [formProps?.parentCrumbs, tHeader]
  );

  const containedReports = useMemo(
    // Only the React Compiler needs these dependencies to line up.
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    () => reportWithStoreFields?.contains?.map(({ related_event: report }) => report) || [],
    [reportWithStoreFields?.contains]
  );

  const fetchEventDebounced = useMemo(
    () => debounce((id) => dispatch(fetchEvent(id)), FETCH_EVENT_DEBOUNCE_TIME, { leading: true }),
    [dispatch]
  );

  const linkedPatrolIds = reportWithStoreFields?.patrols;
  const linkedPatrols = useMemo(
    () => linkedPatrolIds?.map((id) => patrolStore[id]).filter((patrol) => !!patrol) || [],
    [linkedPatrolIds, patrolStore]
  );

  const linkedReportIds = useMemo(() => {
    let linkedReportIds = [];

    if (Array.isArray(reportWithStoreFields?.is_contained_in)) {
      linkedReportIds = [
        ...linkedReportIds,
        ...reportWithStoreFields.is_contained_in.map((containedIn) => containedIn.related_event.id),
      ];
    }
    if (Array.isArray(reportWithStoreFields?.is_linked_to)) {
      linkedReportIds = [
        ...linkedReportIds,
        ...reportWithStoreFields.is_linked_to.map((linkedTo) => linkedTo.related_event.id),
      ];
    }

    return linkedReportIds;
  }, [reportWithStoreFields.is_contained_in, reportWithStoreFields.is_linked_to]);

  const linkedReports = useMemo(
    () => linkedReportIds?.map((id) => eventStore[id]).filter((report) => !!report) || [],
    [eventStore, linkedReportIds]
  );

  const reportAttachments = useMemo(
    // Only the React Compiler needs these dependencies to line up.
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    () => Array.isArray(reportForm?.files) ? reportForm.files : [],
    [reportForm?.files]
  );

  // Only the React Compiler needs these dependencies to line up.
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const reportNotes = useMemo(() => Array.isArray(reportForm?.notes) ? [...reportForm.notes] : [], [reportForm?.notes]);

  const reportChanges = useMemo(() => {
    if (!originalReport || !reportForm) {
      return {};
    }

    const { properties: schemaProps } = eventSchema?.schema ?? {};
    const formattedReportDiffs = calculateFormattedReportDiffs(reportForm, originalReport);
    return formattedReportDiffs.reduce((accumulator, [key, reportField]) => {
      if (key === EVENT_DETAILS_KEY) {
        const reportFieldsChanges = calculateSchemaFieldsChanges(reportField, schemaProps, originalReport);
        return Object.entries(reportFieldsChanges).length > 0
          ? { ...accumulator, [key]: reportFieldsChanges }
          : accumulator;
      }

      // A title only changes when the title it shows does.
      if (key === 'title' && calcTitleAndSubtitle(reportField, eventTypeTitle).title.trim()
        === calcTitleAndSubtitle(originalReport.title, eventTypeTitle).title.trim()) {
        return accumulator;
      }

      return { ...accumulator, [key]: reportField };
    }, {});
  }, [eventSchema, eventTypeTitle, originalReport, reportForm]);

  const newNotesAdded = useMemo(
    () => notesToAdd.length > 0 && notesToAdd.some((noteToAdd) => noteToAdd.text),
    [notesToAdd]
  );

  const hasUploadsInProgress = attachmentsToAdd.some(
    (attachmentToAdd) => attachmentToAddUploadStatuses[attachmentToAdd.uploadId] === 'in_progress'
  );

  const hasSavableAttachmentsToAdd = attachmentsToAdd.some(
    (attachmentToAdd) => attachmentToAddUploadStatuses[attachmentToAdd.uploadId] !== 'failed'
  );

  const hasUnsavedChanges = hasSavableAttachmentsToAdd || newNotesAdded || Object.keys(reportChanges).length > 0;

  // An event being added somewhere is discarded on leaving, even untouched.
  const shouldShowNavigationPrompt = !isSaving
    && !redirectTo
    && (isAddedReport || isPatrolAddedReport || hasUnsavedChanges);

  const canLinkReport = !isAddedReport && !isPatrolAddedReport && !isCommunity;

  const shouldShowAddReportButton = !isAddedReport
    && !isPatrolAddedReport
    && !relationshipButtonDisabled
    && !isCollectionChild
    && !isCommunity
    && !hasUploadsInProgress;

  const onClearErrors = useCallback(() => setSaveError(null), []);

  const onSaveSuccess = useCallback((reportToSubmit, redirectTo) => async (results) => {
    await onSaveSuccessCallback?.(results);

    if (isAddedReport) {
      onSaveAddedReportCallback?.();
    } else if (isCommunity) {
      onBack?.();
    } else if (redirectToFromFormProps || redirectTo) {
      setRedirectTo(redirectToFromFormProps || redirectTo);
      setScrollPosition(TAB_KEYS.EVENTS, 0);
    }

    if (reportToSubmit.is_collection && reportToSubmit.state) {
      return Promise.all(reportToSubmit.contains
        .map(contained => contained.related_event.id)
        .map(id => dispatch(setEventState(id, reportToSubmit.state))));
    }

    return results;
  }, [
    dispatch,
    isAddedReport,
    isCommunity,
    onBack,
    onSaveAddedReportCallback,
    onSaveSuccessCallback,
    redirectToFromFormProps,
    setScrollPosition,
  ]);

  const onSaveError = useCallback((e) => {
    setSaveError(generateErrorListForApiResponseDetails(e, t));
    onSaveErrorCallback?.(e);
    setTimeout(onClearErrors, CLEAR_ERRORS_TIMEOUT);
  }, [onClearErrors, onSaveErrorCallback, t]);

  const onSaveReport = useCallback((redirectToAfterSave, shouldFetchAfterSave = !isAddedReport && !isCommunity) => {
    if (isSaving) {
      return;
    }

    if (hasUploadsInProgress) {
      toast.warn(tDetailsView('uploadsInProgressMessage'));

      reportTracker.track('Attachment upload blocked save', 'event');

      return;
    }

    reportTracker.track(`Start save for ${isNewReport ? 'new' : 'existing'} report`);

    setIsSaving(true);

    let reportToSubmit;
    if (isNewReport) {
      reportToSubmit = reportForm;

      if (Object.hasOwn(reportToSubmit, 'location') && !reportToSubmit.location) {
        // This in-place change is intended.
        // eslint-disable-next-line react-hooks/immutability
        reportToSubmit.location = null;
      }
    } else {
      reportToSubmit = {
        ...reportChanges,
        event_details: normalizeChoiceListValues(reportForm.event_details, formElements),
        id: reportForm.id,
        location: originalReport.location,
      };

      if (Object.hasOwn(reportChanges, 'location')) {
        reportToSubmit.location = reportChanges.location
          ? { ...originalReport.location, ...reportChanges.location }
          : null;
      }

      if (Object.hasOwn(reportChanges, 'reported_by')) {
        reportToSubmit.reported_by = reportForm.reported_by;
      }

      if (reportChanges.notes) {
        reportToSubmit.notes = reportForm.notes.map((note) => ({ ...note, text: note.text.trim() }));
      }

      if (reportToSubmit.contains) {
        delete reportToSubmit.contains;
      }
    }

    const newNotes = notesToAdd.reduce(
      (accumulator, noteToAdd) => noteToAdd.text ? [...accumulator, { text: noteToAdd.text.trim(), tmpId: undefined }] : accumulator,
      []
    );
    // Only a community visitor's files still go up whole, once the event saves.
    const newAttachments = isCommunity ? attachmentsToAdd.map((attachmentToAdd) => attachmentToAdd.file) : [];
    const saveActions = generateSaveActionsForReportLikeObject(reportToSubmit, 'report', newNotes, newAttachments, communityInputValue);
    const uploadedAttachmentsToAdd = attachmentsToAdd.filter(
      (attachmentToAdd) => attachmentToAddUploadStatuses[attachmentToAdd.uploadId] === 'complete'
    );
    // A failed upload can never be attached, so a save drops it with the rest.
    const failedAttachmentsToAdd = attachmentsToAdd.filter(
      (attachmentToAdd) => attachmentToAddUploadStatuses[attachmentToAdd.uploadId] === 'failed'
    );
    return executeSaveActions(saveActions)
      // The event is saved by now, so a failed attachment only warns: failing
      // the save would let a second one create the event again.
      .then(async (results) => {
        const attachResults = await Promise.allSettled(uploadedAttachmentsToAdd.map(
          (attachmentToAdd) => dispatch(attachEventFile(results[0].data.data.id, attachmentToAdd.uploadId))
        ));

        // A later step may fail, and a retry must not attach these twice.
        const droppedAttachments = [
          ...uploadedAttachmentsToAdd.filter((_, index) => attachResults[index].status === 'fulfilled'),
          ...failedAttachmentsToAdd,
        ];
        droppedAttachments.forEach((droppedAttachment) => dispatch(removeFile(droppedAttachment.uploadId)));
        setAttachmentsToAdd((prevAttachmentsToAdd) => prevAttachmentsToAdd.filter(
          (attachmentToAdd) => !droppedAttachments.includes(attachmentToAdd)
        ));

        if (attachResults.some((attachResult) => attachResult.status === 'rejected')) {
          toast.error(tDetailsView('attachmentsSaveErrorMessage'));

          reportTracker.track('Attachment attach failed', 'event');
        }

        return results;
      })
      .then((results) => {
        if (reportForm.is_collection && reportChanges.state) {
          return Promise.all((reportWithStoreFields.contains ?? [])
            .map(contained => contained.related_event.id)
            .map(id => dispatch(setEventState(id, reportChanges.state))));
        }
        return results;
      })
      .then(onSaveSuccess(reportToSubmit, redirectToAfterSave))
      .then((results) => {
        if (shouldFetchAfterSave) {
          const createdReport = results.length ? results[0] : results;
          dispatch(fetchEvent(createdReport.data.data.id));
        }
        return results;
      })
      .catch(onSaveError)
      .finally(() => setIsSaving(false));
  }, [
    attachmentToAddUploadStatuses,
    attachmentsToAdd,
    communityInputValue,
    dispatch,
    formElements,
    hasUploadsInProgress,
    isAddedReport,
    isCommunity,
    isNewReport,
    isSaving,
    notesToAdd,
    onSaveError,
    onSaveSuccess,
    originalReport.location,
    reportChanges,
    reportForm,
    reportTracker,
    reportWithStoreFields.contains,
    tDetailsView,
  ]);

  // Once saved, a new event opens at its own path, linked or not.
  const onSaveNewReport = useCallback(async () => {
    const results = await onSaveReport(undefined, false);
    const savedReport = results?.[0].data.data;
    if (savedReport) {
      setRedirectTo([`/${TAB_KEYS.EVENTS}/${savedReport.id}`, { replace: true }]);
    }

    return savedReport;
  }, [onSaveReport]);

  const onChangeTitle = useCallback(
    (newTitle) => setReportForm({ ...reportForm, title: newTitle }),
    [reportForm, setReportForm]
  );

  const onReportedByChange = useCallback((selection) => {
    const reportedBySelection = { reported_by: selection || null };
    const selectionCoordinates = selection?.last_position?.geometry?.coordinates;
    if (selectionCoordinates) {
      reportedBySelection.location = { latitude: selectionCoordinates[1], longitude: selectionCoordinates[0] };
    }

    setReportForm({ ...reportForm, ...reportedBySelection });

    reportTracker.track('Change Report Reported By');
  }, [reportForm, reportTracker, setReportForm]);

  const onPriorityChange = useCallback(({ value: priority }) => {
    setReportForm({ ...reportForm, priority });

    reportTracker.track('Click \'Priority\' option', `Priority:${priority}`);
  }, [reportForm, reportTracker]);

  const onReportGeometryChange = useCallback((geometry) => {
    setReportForm({ ...reportForm, geometry, location: null });

    reportTracker.track('Change Report Geometry');
  }, [reportForm, reportTracker]);

  const onReportLocationChange = useCallback((location) => {
    setReportForm({ ...reportForm, location });

    reportTracker.track('Change Report Location');
  }, [reportForm, reportTracker]);

  const onReportDateChange = useCallback((date = null) => {
    const now = new Date();

    setReportForm({ ...reportForm, time: date && date > now ? now : date });
  }, [reportForm]);

  const onReportStateChange = useCallback((state) => {
    setReportForm({ ...reportForm, state });

    reportTracker.track(`Change Report State to ${state}`);
  }, [reportForm, reportTracker]);

  const onLegacyFormChange = useCallback((event) => {
    const eventDetails = reportForm.event_details ?? {};
    const eventDetailsKeys = new Set([...Object.keys(eventDetails), ...Object.keys(event.formData)]);
    // rjsf unsets (deletes) or sets to undefined a cleared leaf field's key,
    // so a missing or undefined value in event.formData means the field was cleared.
    const nextEventDetails = [...eventDetailsKeys].reduce((accumulator, eventDetailKey) => ({
      ...accumulator,
      [eventDetailKey]: event.formData[eventDetailKey] === undefined ? '' : event.formData[eventDetailKey]
    }), {});

    setReportForm({ ...reportForm, event_details: nextEventDetails });
  }, [reportForm]);

  // Only the React Compiler needs these dependencies to line up.
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const onFormError = useCallback((errors) => {
    const formattedErrors = errors.map((error) => ({
      ...error,
      label: eventSchema.schema?.properties?.[error.linearProperty]?.title ?? error.linearProperty,
    }));

    setSaveError([...formattedErrors]);
  }, [eventSchema?.schema?.properties]);

  const onFormSubmit = useCallback(
    () => onSaveReport(isCommunity ? null : `/${TAB_KEYS.EVENTS}`),
    [isCommunity, onSaveReport]
  );

  const onFormDataChange = useCallback((formData) => {
    setReportForm((reportForm) => ({
      ...reportForm,
      event_details: formData,
    }));
  }, []);

  const onDeleteAttachment = useCallback((file) => {
    const deletedAttachment = attachmentsToAdd.find((attachmentToAdd) => attachmentToAdd.file === file);

    if (deletedAttachment.uploadId) {
      dispatch(removeFile(deletedAttachment.uploadId));
    }

    setAttachmentsToAdd(attachmentsToAdd.filter((attachmentToAdd) => attachmentToAdd !== deletedAttachment));
  }, [attachmentsToAdd, dispatch]);

  const onDoneNote = useCallback((note) => {
    const isNew = !!note.tmpId;
    const notes = isNew ? notesToAdd : reportNotes;
    const updatedNotes = notes.map((currentNote) => {
      if (areNotesEqual(currentNote, note)) {
        const text = currentNote.text.trim();
        return {
          ...currentNote,
          originalText: text,
          text
        };
      }
      return currentNote;
    });

    if (isNew) {
      setNotesToAdd(updatedNotes);
    } else {
      setReportForm({ ...reportForm, notes: updatedNotes });
    }
  }, [notesToAdd, reportForm, reportNotes]);

  const onDeleteNote = useCallback((note) => {
    setNotesToAdd(notesToAdd.filter((noteToAdd) => noteToAdd !== note));
  }, [notesToAdd]);

  const onCancelNote = useCallback((note) => {
    const isNew = !!note.tmpId;
    const notes = isNew ? notesToAdd : reportNotes;
    const updatedNotes = notes.map((currentNote) =>
      areNotesEqual(currentNote, note)
        ? { ...currentNote, text: currentNote.originalText }
        : currentNote
    );
    if (isNew) {
      setNotesToAdd(updatedNotes);
    } else {
      setReportForm({ ...reportForm, notes: updatedNotes });
    }
  }, [notesToAdd, reportForm, reportNotes]);

  const onChangeNote = useCallback((originalNote, { target: { value } }) => {
    const editedNote = {
      ...originalNote,
      text: value
    };
    const isNew = !!originalNote.tmpId;

    if (isNew) {
      setNotesToAdd(notesToAdd.map((noteToAdd) => noteToAdd === originalNote ? editedNote : noteToAdd));
    } else {
      setReportForm({
        ...reportForm,
        notes: reportNotes.map((reportNote) => reportNote === originalNote ? editedNote : reportNote),
      });
    }

    return editedNote;
  }, [notesToAdd, reportForm, reportNotes, setReportForm]);

  const onAddNote = useCallback(() => {
    const userHasNewNoteEmpty = notesToAdd.some((noteToAdd) => !noteToAdd.originalText);
    if (userHasNewNoteEmpty) {
      window.alert(t('reportDetailView.cantAddNoteAlert'));
    } else {
      const newNote = {
        creationDate: new Date().toISOString(),
        ref: newNoteRef,
        text: '',
        tmpId: uuid(),
      };
      setNotesToAdd([...notesToAdd, newNote]);

      reportTracker.track('Added Note');

      setTimeout(() => {
        newNoteRef?.current?.scrollIntoView?.({ behavior: 'smooth' });
      }, parseFloat(activitySectionStyles.cardToggleTransitionTime));
    }
  }, [notesToAdd, reportTracker, t]);

  const onAddAttachments = useCallback((files) => {
    const filesArray = convertFileListToArray(files);
    // A failed upload is not a duplicate, so the same file can be picked again.
    const isFailedUpload = (attachmentToAdd) => attachmentToAddUploadStatuses[attachmentToAdd.uploadId] === 'failed';
    const uploadableFiles = filterDuplicateUploadFilenames(
      [
        ...reportAttachments,
        ...attachmentsToAdd.filter((attachmentToAdd) => !isFailedUpload(attachmentToAdd))
          .map((attachmentToAdd) => attachmentToAdd.file),
      ],
      filesArray
    );

    if (uploadableFiles.length) {
      const replacedAttachments = attachmentsToAdd.filter((attachmentToAdd) => isFailedUpload(attachmentToAdd)
        && uploadableFiles.some((uploadableFile) => uploadableFile.name === attachmentToAdd.file.name));
      replacedAttachments.forEach((replacedAttachment) => dispatch(removeFile(replacedAttachment.uploadId)));

      setTimeout(() => {
        newAttachmentRef?.current?.scrollIntoView?.({ behavior: 'smooth' });
      }, parseFloat(activitySectionStyles.cardToggleTransitionTime));

      setAttachmentsToAdd([
        ...attachmentsToAdd.filter((attachmentToAdd) => !replacedAttachments.includes(attachmentToAdd)),
        ...uploadableFiles.map((uploadableFile) => ({
          creationDate: new Date().toISOString(),
          file: uploadableFile,
          ref: newAttachmentRef,
          uploadId: isCommunity ? undefined : dispatch(uploadFile(uploadableFile, null, uploadOwnerIdRef.current)),
        })),
      ]);

      reportTracker.track('Added Attachment');
    }

  }, [attachmentToAddUploadStatuses, attachmentsToAdd, dispatch, isCommunity, reportAttachments, reportTracker]);

  // The hook's result is new each render, but its removals keep their identity.
  const removeFromIncident = eventLinking.removeFromIncident;
  const removeFromPatrol = eventLinking.removeFromPatrol;

  // An event can sit in several incidents, so the child leaves this one.
  const onRemoveContainedReport = useCallback(async (containedReport) => {
    if (await removeFromIncident(containedReport, reportForm.id)) {
      focusFirstShownHeading([activityHeadingRef, linksHeadingRef, historyHeadingRef]);
    }
  }, [removeFromIncident, reportForm.id]);

  const onRemoveFromIncident = useCallback(async (event, incidentId) => {
    if (await removeFromIncident(event, incidentId)) {
      focusFirstShownHeading([linksHeadingRef, historyHeadingRef]);
    }
  }, [removeFromIncident]);

  const onRemoveFromPatrol = useCallback(async (event, patrolId) => {
    if (await removeFromPatrol(event, patrolId)) {
      focusFirstShownHeading([linksHeadingRef, historyHeadingRef]);
    }
  }, [removeFromPatrol]);

  // A failed save shows its own errors, and one under way returns nothing.
  const onSaveAddedReport = useCallback(([{ data: { data: secondReportSaved } }]) => {
    onSaveReport(undefined, false)?.then(async (results) => {
      const thisReportSaved = results?.[0].data.data;
      if (thisReportSaved) {
        try {
          if (reportForm.is_collection) {
            reportTracker.track('Added report to incident');

            const collectionRefreshedResults = await dispatch(
              addEventToIncident(secondReportSaved.id, thisReportSaved.id)
            );

            onSaveSuccess({})(collectionRefreshedResults);
          } else {
            setIsSaving(true);
            const { data: { data: incidentCollection } } = await dispatch(createEvent(createNewIncidentCollection()));
            // Each addition refetches the incident, so the last one holds both.
            await dispatch(addEventToIncident(thisReportSaved.id, incidentCollection.id));
            const collectionRefreshedResults = await dispatch(
              addEventToIncident(secondReportSaved.id, incidentCollection.id)
            );

            reportTracker.track('Added report to report');
            onSaveSuccess({}, [
              `/${TAB_KEYS.EVENTS}/${incidentCollection.id}`,
              { replace: true },
            ])(collectionRefreshedResults);
          }
        } catch (error) {
          setIsSaving(false);
          onSaveError(error);
        }
      }
    });
  }, [dispatch, onSaveError, onSaveReport, onSaveSuccess, reportForm.is_collection, reportTracker]);

  const addReportFormProps = useMemo(() => ({
    onSaveSuccess: onSaveAddedReport,
    // A self-navigation, so the added event closes through the prompt.
    parentCrumbs: [...parentCrumbs, {
      label: displayTitle,
      replace: true,
      state: location.state,
      to: `${location.pathname}${location.search}`,
    }],
    relationshipButtonDisabled: true,
  }), [
    displayTitle,
    location.pathname,
    location.search,
    location.state,
    onSaveAddedReport,
    parentCrumbs,
  ]);

  const onClickSaveButton = useCallback(() => {
    reportTracker.track('Click "save" button');

    submitFormButtonRef?.current?.click();
  }, [reportTracker]);

  const onClickSaveAndSetState = useCallback((targetState) => {
    setReportForm({ ...reportForm, state: targetState });
    setTimeout(() => {
      onClickSaveButton();
    });
  }, [onClickSaveButton, reportForm]);

  const trackDiscard = useCallback(() => {
    reportTracker.track(`Discard changes to ${isNewReport ? 'new' : 'existing'} report`);
  }, [isNewReport, reportTracker]);

  const onNavigationContinue = useCallback(async (shouldSave = false) => {
    if (shouldSave && hasUploadsInProgress) {
      toast.warn(tDetailsView('uploadsInProgressMessage'));

      reportTracker.track('Attachment upload blocked save', 'event');

      return false;
    }

    if (shouldSave && !isPatrolAddedReport) {
      onClickSaveButton();
      return !formValidator.validateFormData(reportForm, eventSchema?.schema)?.errors?.length;
    }

    if (shouldSave && isPatrolAddedReport) {
      await onSaveReport();
    }

    if (!shouldSave) {
      if (isAddedReport) {
        onCancelAddedReport?.();
      }
      trackDiscard();
    }

    return true;
  }, [
    eventSchema?.schema,
    hasUploadsInProgress,
    isPatrolAddedReport,
    onClickSaveButton,
    reportForm,
    reportTracker,
    onSaveReport,
    isAddedReport,
    tDetailsView,
    trackDiscard,
    onCancelAddedReport,
  ]);

  // An added event closes through a self-navigation, so both go through the
  // prompt.
  const onClickCancelButton = useCallback(() => {
    reportTracker.track('Click "cancel" button');

    if (isAddedReport) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: location.state });
    } else {
      navigate(...redirectToFromFormProps);
    }
  }, [
    isAddedReport,
    location.pathname,
    location.search,
    location.state,
    navigate,
    redirectToFromFormProps,
    reportTracker,
  ]);

  useEffect(() => {
    if (!!reportForm && !!eventType && !eventSchema) {
      dispatch(fetchEventTypeSchema(reportForm.event_type, reportForm.id, communityInputValue));
    }
  }, [communityInputValue, eventSchema, dispatch, eventType, reportForm]);

  useEffect(() => {
    if (linkedPatrolIds?.length > 0) {
      // A linked patrol can be gone by the time the event is opened.
      linkedPatrolIds.forEach((id) => !patrolStore[id] && dispatch(fetchPatrol(id)).catch(() => {}));
    }
  }, [dispatch, linkedPatrolIds, patrolStore]);

  useEffect(() => {
    if (linkedReportIds?.length > 0) {
      linkedReportIds.forEach((id) => !eventStore[id] && fetchEventDebounced(id));
    }
  }, [eventStore, fetchEventDebounced, linkedReportIds]);

  useEffect(() => {
    if (redirectTo) {
      navigate(...(Array.isArray(redirectTo) ? redirectTo : [redirectTo]));
    }
  }, [navigate, redirectTo]);

  useEffect(() => {
    const shouldUpdateMapEvent = reportChanges?.geometry ||
      reportChanges?.location ||
      reportChanges?.priority !== undefined ||
      reportChanges?.time ||
      reportChanges?.title;
    if (!isNewReport && shouldUpdateMapEvent) {
      dispatch(setLocallyEditedEvent(reportForm));
    } else {
      dispatch(unsetLocallyEditedEvent());
    }
  }, [
    dispatch,
    isNewReport,
    reportChanges?.geometry,
    reportChanges?.location,
    reportChanges?.priority,
    reportChanges?.time,
    reportChanges?.title,
    reportForm,
  ]);

  useEffect(() => () => dispatch(unsetLocallyEditedEvent()), [dispatch]);

  useEffect(() => {
    const uploadOwnerId = uploadOwnerIdRef.current;

    return () => dispatch(clearUserContent(uploadOwnerId));
  }, [dispatch]);

  const shouldRenderActivitySection = (reportAttachments.length
    + attachmentsToAdd.length
    + reportNotes.length
    + notesToAdd.length
    + containedReports.length) > 0;
  const shouldRenderHistorySection = reportWithStoreFields?.updates;
  const shouldRenderLinksSection = !!linkedReports.length || !!linkedPatrols.length;

  return <div
    className={`${styles.reportDetailView} ${isCommunity ? styles.community : ''} ${className || ''}`}
    data-testid="reportManagerContainer"
    ref={printableContentRef}
    >
    <NavigationPromptModal onContinue={onNavigationContinue} when={shouldShowNavigationPrompt} />

    <Header
      canLinkReport={canLinkReport}
      // A save sends the form as it was, so nothing can change until it ends.
      inert={isSaving}
      isChangingLinks={eventLinking.linkingEventIds.has(reportForm.id)}
      isCommunity={isCommunity}
      isPanelTitle={!isAddedReport && !isPatrolAddedReport && !isCommunity}
      isReadOnly={eventType?.readonly}
      isStateDirty={Object.hasOwn(reportChanges, 'state')}
      isTitleDirty={Object.hasOwn(reportChanges, 'title')}
      onChangeState={onReportStateChange}
      onChangeTitle={onChangeTitle}
      onOpenLinkModal={eventLinking.openLinkModal}
      onRemoveFromIncident={eventLinking.removeFromIncident}
      onRemoveFromPatrol={eventLinking.removeFromPatrol}
      onSaveNewReport={isNewReport ? onSaveNewReport : null}
      parentCrumbs={parentCrumbs}
      printableContentRef={printableContentRef}
      report={reportWithStoreFields}
      savedState={originalReport.state}
    />

    {saveError && <ErrorMessages
      errorData={saveError}
      onClose={onClearErrors}
      title={t('reportDetailView.saveErrorMessage')}
    />}

    <div className={styles.body} inert={isSaving}>
      <QuickLinks scrollTopOffset={QUICK_LINKS_SCROLL_TOP_OFFSET}>
        {!isCommunity && <QuickLinks.NavigationBar className={styles.navigationBar}>
          <QuickLinks.Anchor
            anchorTitle={t('reportDetailView.quickLinks.detailsAnchor')}
            iconComponent={<PencilWritingIcon />}
            onClick={() => reportTracker.track(
              `Click the "Details" quicklink in a ${isNewReport ? 'new' : 'existing'} report`
            )}
          />

          <QuickLinks.Anchor
            anchorTitle={t('reportDetailView.quickLinks.activityAnchor')}
            iconComponent={<BulletListIcon />}
            onClick={() => reportTracker.track(
              `Click the "Activity" quicklink in a ${isNewReport ? 'new' : 'existing'} report`
            )}
          />

          <QuickLinks.Anchor
            anchorTitle={t('reportDetailView.quickLinks.linksAnchor')}
            iconComponent={<LinkIcon />}
            onClick={() => reportTracker.track(
              `Click the "Links" quicklink in a ${isNewReport ? 'new' : 'existing'} report`
            )}
          />

          <QuickLinks.Anchor
            anchorTitle={t('reportDetailView.quickLinks.historyAnchor')}
            iconComponent={<HistoryIcon />}
            onClick={() => reportTracker.track(
              `Click the "History" quicklink in a ${isNewReport ? 'new' : 'existing'} report`
            )}
          />
        </QuickLinks.NavigationBar>}

        <div className={styles.content}>
          <QuickLinks.SectionsWrapper>
            <QuickLinks.Section anchorTitle={t('reportDetailView.quickLinks.detailsAnchor')}>
              <DetailsSection
                communityInputValue={communityInputValue}
                eventSchema={eventSchema}
                hidePriority={hidePriority}
                hideReportedBy={hideReportedBy}
                isCommunity={isCommunity}
                isBehindAddedEvent={isBehindAddedEvent}
                isCollection={isCollection}
                isNewEvent={isNewReport}
                onFormDataChange={onFormDataChange}
                onFormError={onFormError}
                onFormSubmit={onFormSubmit}
                onLegacyFormChange={onLegacyFormChange}
                onPriorityChange={onPriorityChange}
                onReportDateChange={onReportDateChange}
                onReportedByChange={onReportedByChange}
                onReportGeometryChange={onReportGeometryChange}
                onReportLocationChange={onReportLocationChange}
                reportForm={reportForm}
                submitFormButtonRef={submitFormButtonRef}
                formValidator={formValidator}
              />
            </QuickLinks.Section>

            {shouldRenderActivitySection && <div className={styles.sectionSeparation} />}

            <QuickLinks.Section
              anchorTitle={t('reportDetailView.quickLinks.activityAnchor')}
              className={styles.section}
              hidden={!shouldRenderActivitySection}
            >
              <ActivitySection
                attachments={reportAttachments}
                attachmentsToAdd={attachmentsToAdd}
                containedReports={containedReports}
                headingRef={activityHeadingRef}
                isCommunity={isCommunity}
                notes={reportNotes}
                notesToAdd={notesToAdd}
                onDeleteAttachment={onDeleteAttachment}
                onDeleteNote={onDeleteNote}
                onChangeNote={onChangeNote}
                reportAttachments={reportAttachments}
                reportNotes={reportNotes}
                onCancelNote={onCancelNote}
                onDoneNote={onDoneNote}
                onRemoveContainedReport={isCollection ? onRemoveContainedReport : null}
                removeContainedReportFrom={EVENT_LINK_TARGET_TYPES.INCIDENT}
                removingContainedReportIds={eventLinking.linkingEventIds}
              />
            </QuickLinks.Section>

            {shouldRenderLinksSection && <div className={styles.sectionSeparation} />}

            <QuickLinks.Section
              anchorTitle={t('reportDetailView.quickLinks.linksAnchor')}
              className={styles.section}
              hidden={!shouldRenderLinksSection}
            >
              <LinksSection
                headingRef={linksHeadingRef}
                isChangingLinks={eventLinking.linkingEventIds.has(reportForm.id)}
                linkedPatrols={linkedPatrols}
                linkedReports={linkedReports}
                onRemoveFromIncident={onRemoveFromIncident}
                onRemoveFromPatrol={onRemoveFromPatrol}
                report={eventFromStore}
              />
            </QuickLinks.Section>

            {shouldRenderHistorySection && <div className={styles.historySectionSeparation} />}

            <QuickLinks.Section
              anchorTitle={t('reportDetailView.quickLinks.historyAnchor')}
              className={styles.section}
              hidden={!shouldRenderHistorySection}
            >
              <HistorySection
                className={styles.historySection}
                headingRef={historyHeadingRef}
                updates={reportWithStoreFields?.updates || []}
              />
            </QuickLinks.Section>
          </QuickLinks.SectionsWrapper>

        </div>
      </QuickLinks>
    </div>

    <Footer
      addReportFormProps={addReportFormProps}
      isAddedReport={isAddedReport}
      isCommunity={isCommunity}
      isSaveDisabled={(!isNewReport && !hasUnsavedChanges) || hasUploadsInProgress}
      isSaveMenuDisabled={hasUploadsInProgress}
      isSaving={isSaving}
      onAddAttachments={onAddAttachments}
      onAddNote={onAddNote}
      onAddReport={onAddReport}
      onCancel={isAddedReport || isPatrolAddedReport ? onClickCancelButton : null}
      onSave={onClickSaveButton}
      onSaveAndSetState={onClickSaveAndSetState}
      report={originalReport}
      shouldShowAddReportButton={shouldShowAddReportButton}
    />

    <DelayedUnmount isMounted={eventLinking.isLinkModalOpen}>
      <LinkEventModal
        canCreateIncident={linkModalEventPermissions.canCreateIncident}
        event={eventLinking.linkModalEvent}
        isLinking={eventLinking.isLinking}
        onAdd={eventLinking.addToLinkTarget}
        onCreateIncident={eventLinking.addToNewIncident}
        onHide={eventLinking.closeLinkModal}
        show={eventLinking.isLinkModalOpen}
        type={eventLinking.linkModalType}
      />
    </DelayedUnmount>
  </div>;
};

export default memo(ReportDetailView);
