import { useCallback, useEffect, useId, useRef, useState } from 'react';
import isEqual from 'react-fast-compare';
import { toast } from 'react-toastify';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import buildLegSegment from '../LegForm/utils/buildLegSegment';
import buildNewPatrolLegDraft from './utils/buildNewPatrolLegDraft';
import { calcTitleAndSubtitle } from '../../../utils/titles';
import { createPatrol } from '../../../ducks/patrols';
import { fetchPatrolTypes } from '../../../ducks/patrol-types';
import { getRecentRadioLocation } from '../../../utils/subjects';
import { NEW_PATROL_CATEGORY, TrackerContext, trackEventFactory } from '../../../utils/analytics';
import { PATROL_TYPE_QUERY_PARAMETER, TAB_KEYS } from '../../../constants';
import { updateUserPreferences } from '../../../ducks/user-preferences';
import useNavigate from '../../../hooks/useNavigate';
import { usePatrolsPermissions } from '../../../hooks/usePermissions';

import DetailViewLoader from '../DetailViewLoader';
import Footer from './Footer';
import Header from './Header';
import LegForm from '../LegForm';
import NavigationPromptModal from '../../../NavigationPromptModal';

import * as styles from './styles.module.scss';

const newPatrolTracker = trackEventFactory(NEW_PATROL_CATEGORY);

const NewPatrolContent = ({ initialPatrolType }) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const store = useStore();
  const { t } = useTranslation('patrols', { keyPrefix: 'newPatrol' });

  const navigate = useNavigate();

  const autoEndPatrols = useSelector((state) => state.view.userPreferences.autoEndPatrols);
  const autoStartPatrols = useSelector((state) => state.view.userPreferences.autoStartPatrols);

  const legFormId = useId();

  const [createdPatrolId, setCreatedPatrolId] = useState(null);
  const [editedTitle, setEditedTitle] = useState(null);
  const [initialLeg, setInitialLeg] = useState(() => buildNewPatrolLegDraft({
    isAutoEnd: autoEndPatrols,
    isAutoStart: autoStartPatrols,
    patrolData: location.state?.patrolData,
    patrolType: initialPatrolType,
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [leg, setLeg] = useState(initialLeg);

  const title = editedTitle ?? leg.patrolType.display;

  // A title only changes when the title it shows does.
  const isTitleDirty = editedTitle !== null
    && calcTitleAndSubtitle(editedTitle, leg.patrolType.display).title.trim() !== leg.patrolType.display.trim();

  const hasUnsavedChanges = isTitleDirty || !isEqual(leg, initialLeg);

  const onChangeLeg = useCallback((legChanges, { isDefaultData = false } = {}) => {
    // Starting and ending by itself is a preference the next patrol inherits.
    if ('isAutoEnd' in legChanges) {
      dispatch(updateUserPreferences({ autoEndPatrols: legChanges.isAutoEnd }));
    }
    if ('isAutoStart' in legChanges) {
      dispatch(updateUserPreferences({ autoStartPatrols: legChanges.isAutoStart }));
    }

    // A schema form populates its defaults before the user can touch it, so
    // they belong to the draft handed over rather than to an edit of it.
    if (isDefaultData) {
      setInitialLeg((prevInitialLeg) => ({ ...prevInitialLeg, ...legChanges }));
    }

    // Team leads come without positions, so the live subject on the map has to
    // say where they are, read here to spare a render on every position update.
    const teamLeadLocation = getRecentRadioLocation(
      store.getState().data.subjectStore[legChanges.teamLead?.id] ?? legChanges.teamLead
    );

    setLeg((prevLeg) => ({
      ...prevLeg,
      ...legChanges,
      ...(!!teamLeadLocation && !prevLeg.startLocation && { startLocation: teamLeadLocation }),
    }));
  }, [dispatch, store]);

  const onSubmit = async () => {
    newPatrolTracker.track('Click the "Save Patrol" button in new patrol');

    setIsSaving(true);

    try {
      const { data: { data: createdPatrol } } = await dispatch(createPatrol({
        files: [],
        icon_id: leg.patrolType.icon_id,
        is_collection: false,
        notes: [],
        patrol_segments: [buildLegSegment(leg)],
        priority: leg.patrolType.default_priority ?? 0,
        title: title.trim(),
      }));

      newPatrolTracker.track('Created a patrol from new patrol');

      setCreatedPatrolId(createdPatrol.id);
    } catch (error) {
      toast.error(t('saveErrorMessage'));

      newPatrolTracker.track('Error creating a patrol from new patrol');

      console.warn('Error creating patrol: ', error);

      setIsSaving(false);
    }
  };

  const onContinueNavigation = useCallback(() => {
    newPatrolTracker.track('Discard unsaved changes and navigate away from new patrol');

    return true;
  }, []);

  useEffect(() => {
    // Navigating from an effect instead of the save method to make sure the
    // navigation blocker is freed after the patrol is created.
    if (createdPatrolId) {
      navigate(`/${TAB_KEYS.PATROLS}/${createdPatrolId}`, { replace: true });
    }
  }, [createdPatrolId, navigate]);

  return <TrackerContext.Provider value={newPatrolTracker}>
    <NavigationPromptModal
      onContinue={onContinueNavigation}
      showPositiveContinueButton={false}
      when={hasUnsavedChanges && !isSaving}
    />

    <div className={styles.newPatrol}>
      <Header
        isTitleDirty={isTitleDirty}
        onChangeTitle={setEditedTitle}
        patrolType={leg.patrolType}
        title={title}
      />

      <div className={styles.body}>
        <LegForm formId={legFormId} leg={leg} onChangeLeg={onChangeLeg} onSubmit={onSubmit} />
      </div>

      <Footer formId={legFormId} isSaving={isSaving} />
    </div>
  </TrackerContext.Provider>;
};

const NewPatrol = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { hasPatrolsCreatePermission } = usePatrolsPermissions();

  const patrolTypes = useSelector((state) => state.data.patrolTypes);

  const hasRequestedPatrolTypesRef = useRef(false);

  const [hasFetchedPatrolTypes, setHasFetchedPatrolTypes] = useState(false);

  const patrolTypeId = searchParams.get(PATROL_TYPE_QUERY_PARAMETER);

  const arePatrolTypesReady = patrolTypes.length > 0 || hasFetchedPatrolTypes;

  const patrolType = patrolTypes.find(({ id }) => id === patrolTypeId) ?? null;

  useEffect(() => {
    if (patrolTypes.length === 0 && !hasRequestedPatrolTypesRef.current) {
      hasRequestedPatrolTypesRef.current = true;

      dispatch(fetchPatrolTypes())
        .then(() => setHasFetchedPatrolTypes(true))
        .catch(() => navigate(`/${TAB_KEYS.PATROLS}`, { replace: true }));
    }
  }, [dispatch, navigate, patrolTypes.length]);

  useEffect(() => {
    // A patrol needs a type to be created, and a user allowed to create one.
    if (!hasPatrolsCreatePermission || (arePatrolTypesReady && !patrolType)) {
      navigate(`/${TAB_KEYS.PATROLS}`, { replace: true });
    }
  }, [arePatrolTypesReady, hasPatrolsCreatePermission, navigate, patrolType]);

  return patrolType && hasPatrolsCreatePermission
    // Reaching this route again, with another type or start data, must begin a
    // brand new patrol instead of reusing the draft already in the form.
    ? <NewPatrolContent initialPatrolType={patrolType} key={location.state?.temporalId} />
    : <DetailViewLoader variant="legForm" />;
};

export default NewPatrol;
