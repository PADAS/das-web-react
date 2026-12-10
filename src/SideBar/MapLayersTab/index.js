import { useContext, useEffect, useMemo, useState } from 'react';
import omit from 'lodash/omit';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { displayReportsOnMapState, hideSubjects } from '../../ducks/map-layer-filter';
import { getUniqueSubjectGroupSubjectIDs } from '../../utils/subjects';
import { INITIAL_TRACK_STATE, updateHeatmapSubjects, updateTrackState } from '../../ducks/map-ui';
import { MAP_LAYERS_CATEGORY, TrackerContext, trackEventFactory } from '../../utils/analytics';
import { NavigationContext } from '../../NavigationContextProvider';
import { PREVIEW_FEATURES, SIDEBAR_PANEL_TITLE_ID, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { selectHydratedSubjectGroupsWithLastPositionTime, selectNonGearSubjects } from '../../selectors/subjects';
import { TAB_KEYS } from './utils/constants';
import { usePreviewFeature } from '../../hooks';

import AllSubjectsTab from './AllSubjectsTab';
import AnalyzersTab from './AnalyzersTab';
import Checkmark from '../../Checkmark';
import EventsTab from './EventsTab';
import FeaturesTab from './FeaturesTab';
import Filters from './Filters';
import SubjectsTab from './SubjectsTab';

import * as styles from './styles.module.scss';

const mapLayerTracker = trackEventFactory(MAP_LAYERS_CATEGORY);

const MapLayersTab = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.mapLayersTab' });

  const subjectSchemasEnabled = usePreviewFeature(PREVIEW_FEATURES.SUBJECT_SCHEMAS);

  const analyzersEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS]);
  const eventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const nonGearSubjects = useSelector(selectNonGearSubjects);
  const spatialFeaturesEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]);
  const subjectGroups = useSelector(selectHydratedSubjectGroupsWithLastPositionTime);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);

  const { navigationData, setNavigationData } = useContext(NavigationContext);

  // The Subjects tab lists every subject, so Map Layers keeps only a row to
  // show them all, after the other layers.
  const isSubjectsTabLast = subjectSchemasEnabled;

  const defaultActiveKey = useMemo(() => {
    if (subjectsEnabled && !isSubjectsTabLast) {
      return TAB_KEYS.SUBJECTS;
    } else if (spatialFeaturesEnabled) {
      return TAB_KEYS.FEATURES;
    } else if (analyzersEnabled) {
      return TAB_KEYS.ANALYZERS;
    } else if (subjectsEnabled && !eventsEnabled) {
      return TAB_KEYS.SUBJECTS;
    }
    return TAB_KEYS.EVENTS;
  }, [analyzersEnabled, eventsEnabled, isSubjectsTabLast, spatialFeaturesEnabled, subjectsEnabled]);

  const requestedTab = Object.values(TAB_KEYS).includes(navigationData?.mapLayersTab)
    ? navigationData.mapLayersTab
    : null;

  const [activeKey, setActiveKey] = useState(requestedTab ?? defaultActiveKey);
  const [handledNavigationData, setHandledNavigationData] = useState(navigationData);

  // Every navigation carries new data, so a tab asked for again is selected
  // again even after the user picked another one.
  if (navigationData !== handledNavigationData) {
    setHandledNavigationData(navigationData);

    if (requestedTab) setActiveKey(requestedTab);
  }

  const onClearAllMapLayers = () => {
    // The group list leaves out the subjects in no group, so it never hides them.
    const subjectIds = isSubjectsTabLast
      ? nonGearSubjects.map((subject) => subject.id)
      : getUniqueSubjectGroupSubjectIDs(...subjectGroups);

    // We don't want to clear the map features.
    dispatch(hideSubjects(...subjectIds));
    dispatch(displayReportsOnMapState(false));
    dispatch(updateTrackState(INITIAL_TRACK_STATE));
    dispatch(updateHeatmapSubjects([]));

    mapLayerTracker.track('Clicked Clear All link');
  };

  // Back does not clear the context, so this sub-tab would open again.
  useEffect(() => {
    if (navigationData?.mapLayersTab) setNavigationData(omit(navigationData, 'mapLayersTab'));
  }, [navigationData, setNavigationData]);

  // The tabs that support filtering have mountOnEnter and unmountOnExit so
  // Bootstrap correctly calculates the dimension of the collapsibles that will
  // be open by default.
  return <TrackerContext.Provider value={mapLayerTracker}>
    <Tabs
        activeKey={activeKey}
        aria-labelledby={SIDEBAR_PANEL_TITLE_ID}
        className={styles.tabs}
        onSelect={setActiveKey}
        variant="underline"
      >
      {subjectsEnabled && !isSubjectsTabLast && <Tab
        as="section"
        className={styles.tab}
        eventKey={TAB_KEYS.SUBJECTS}
        mountOnEnter
        title={t('subjectsTabTitle')}
        unmountOnExit
      >
        <Filters tab={TAB_KEYS.SUBJECTS} />

        <SubjectsTab />
      </Tab>}

      {spatialFeaturesEnabled && <Tab
        as="section"
        className={styles.tab}
        eventKey={TAB_KEYS.FEATURES}
        mountOnEnter
        title={t('featuresTabTitle')}
        unmountOnExit
      >
        <Filters tab={TAB_KEYS.FEATURES} />

        <FeaturesTab />
      </Tab>}

      {analyzersEnabled && <Tab
        as="section"
        className={styles.tab}
        eventKey={TAB_KEYS.ANALYZERS}
        mountOnEnter
        title={t('analyzersTabTitle')}
        unmountOnExit
      >
        <Filters tab={TAB_KEYS.ANALYZERS} />

        <AnalyzersTab />
      </Tab>}

      {eventsEnabled && <Tab
        as="section"
        className={styles.tab}
        eventKey={TAB_KEYS.EVENTS}
        title={t('eventsTabTitle')}
      >
        <EventsTab />
      </Tab>}

      {subjectsEnabled && isSubjectsTabLast && <Tab
        as="section"
        className={styles.tab}
        eventKey={TAB_KEYS.SUBJECTS}
        title={t('subjectsTabTitle')}
      >
        <AllSubjectsTab />
      </Tab>}
    </Tabs>

    <footer className={styles.footer}>
      <button
        aria-label={t('clearAllMapLayersButtonLabel')}
        className={styles.clearAllMapLayersButton}
        onClick={onClearAllMapLayers}
        type="button"
      >
        <Checkmark />

        {t('clearAllMapLayersButton')}
      </button>
    </footer>
  </TrackerContext.Provider>;
};

export default MapLayersTab;
