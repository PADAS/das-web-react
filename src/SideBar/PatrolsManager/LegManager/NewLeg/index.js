import { useCallback, useEffect, useId, useState } from 'react';
import isEqual from 'react-fast-compare';
import { toast } from 'react-toastify';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useTranslation } from 'react-i18next';

import buildAddLegUpdate from './utils/buildAddLegUpdate';
import buildNewLegDraft from './utils/buildNewLegDraft';
import {
  canPatrolTakeNewLegs,
  displayStartTimeForPatrolSegment,
  earliestStartAfterPatrolSegment,
} from '../../../../utils/patrols';
import { getRecentRadioLocation } from '../../../../utils/subjects';
import { NEW_LEG_CATEGORY, TrackerContext, trackEventFactory } from '../../../../utils/analytics';
import { TAB_KEYS } from '../../../../constants';
import { updatePatrol } from '../../../../ducks/patrols';
import { updateUserPreferences } from '../../../../ducks/user-preferences';
import useNavigate from '../../../../hooks/useNavigate';
import { usePatrolsPermissions } from '../../../../hooks/usePermissions';
import usePatrolState from '../../../../hooks/usePatrolState';

import DetailViewLoader from '../../DetailViewLoader';
import Footer from './Footer';
import Header from './Header';
import LegForm from '../../LegForm';
import NavigationPromptModal from '../../../../NavigationPromptModal';

import * as styles from './styles.module.scss';

const newLegTracker = trackEventFactory(NEW_LEG_CATEGORY);

const NewLeg = ({ patrol }) => {
  const dispatch = useDispatch();
  const store = useStore();
  const { t } = useTranslation('patrols', { keyPrefix: 'newLeg' });

  const navigate = useNavigate();

  const { hasPatrolsUpdatePermission } = usePatrolsPermissions();
  const patrolState = usePatrolState(patrol);

  const autoEndPatrols = useSelector((state) => state.view.userPreferences.autoEndPatrols);
  const autoStartPatrols = useSelector((state) => state.view.userPreferences.autoStartPatrols);
  const patrolTeamAndTrackingOptions = useSelector((state) => state.data.patrolTeamAndTrackingOptions);
  const patrolTypes = useSelector((state) => state.data.patrolTypes);

  const legFormId = useId();

  const previousPatrolSegment = patrol.patrol_segments.at(-1) ?? null;

  const [hasAddedLeg, setHasAddedLeg] = useState(false);
  const [initialLeg, setInitialLeg] = useState(() => buildNewLegDraft({
    isAutoEnd: autoEndPatrols,
    isAutoStart: autoStartPatrols,
    patrolTypes,
    previousPatrolSegment,
    teamAndTrackingOptions: patrolTeamAndTrackingOptions,
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [leg, setLeg] = useState(initialLeg);

  const canAddLeg = hasPatrolsUpdatePermission && canPatrolTakeNewLegs(patrol, patrolState);

  const earliestStartDateTime = previousPatrolSegment ? earliestStartAfterPatrolSegment(previousPatrolSegment) : null;

  const hasUnsavedChanges = !isEqual(leg, initialLeg);

  const previousLegStartDateTime = previousPatrolSegment
    ? displayStartTimeForPatrolSegment(previousPatrolSegment)
    : null;

  const onChangeLeg = useCallback((legChanges, { isDefaultData = false } = {}) => {
    // Whether a patrol starts and ends by itself is a preference the next
    // leg the user plans inherits.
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
    newLegTracker.track('Click the "Save" button in new leg');

    setIsSaving(true);

    try {
      await dispatch(updatePatrol(buildAddLegUpdate(patrol, leg)));

      newLegTracker.track('Added a leg to a patrol from new leg');

      setHasAddedLeg(true);
    } catch (error) {
      toast.error(t('saveErrorMessage'));

      newLegTracker.track('Error adding a leg to a patrol from new leg');

      console.warn('Error adding a leg to a patrol: ', error);

      setIsSaving(false);
    }
  };

  const onContinueNavigation = useCallback(() => {
    newLegTracker.track('Discard unsaved changes and navigate away from new leg');

    return true;
  }, []);

  useEffect(() => {
    // This route is reachable by its url alone.
    if (!canAddLeg) {
      navigate(`/${TAB_KEYS.PATROLS}/${patrol.id}`, { replace: true });
    }
  }, [canAddLeg, navigate, patrol.id]);

  useEffect(() => {
    // Navigating from an effect instead of the save method to make sure the
    // navigation blocker is freed after the leg is added.
    if (hasAddedLeg) {
      navigate(`/${TAB_KEYS.PATROLS}/${patrol.id}`, { replace: true });
    }
  }, [hasAddedLeg, navigate, patrol.id]);

  if (!canAddLeg) {
    return <DetailViewLoader variant="legForm" />;
  }

  return <TrackerContext.Provider value={newLegTracker}>
    <NavigationPromptModal
      onContinue={onContinueNavigation}
      showPositiveContinueButton={false}
      when={hasUnsavedChanges && !isSaving}
    />

    <div className={styles.newLeg}>
      <Header patrol={patrol} patrolType={leg.patrolType} />

      <div className={styles.body}>
        <LegForm
          earliestStartDateTime={earliestStartDateTime}
          formId={legFormId}
          isFirstLeg={patrol.patrol_segments.length === 0}
          leg={leg}
          onChangeLeg={onChangeLeg}
          onSubmit={onSubmit}
          patrolId={patrol.id}
          previousLegStartDateTime={previousLegStartDateTime}
        />
      </div>

      <Footer formId={legFormId} isSaving={isSaving} patrolId={patrol.id} />
    </div>
  </TrackerContext.Provider>;
};

export default NewLeg;
