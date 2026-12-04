import { useContext, useEffect, useMemo, useState } from 'react';
import omit from 'lodash/omit';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { displayReportsOnMapState, hideSubjects } from '../../ducks/map-layer-filter';
import { getUniqueSubjectGroupSubjectIDs } from '../../utils/subjects';
import { INITIAL_TRACK_STATE, updateHeatmapSubjects, updateTrackState } from '../../ducks/map-ui';
import { MAP_LAYERS_CATEGORY, trackEventFactory } from '../../utils/analytics';
import { selectHydratedSubjectGroupsWithLastPositionTime } from '../../selectors/subjects';
import { SIDEBAR_PANEL_HEADING_ID, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { TAB_KEYS } from './utils/constants';

import AnalyzersTab from './AnalyzersTab';
import Checkmark from '../../Checkmark';
import EventsTab from './EventsTab';
import FeaturesTab from './FeaturesTab';
import Filters from './Filters';
import SubjectsTab from './SubjectsTab';

import { NavigationContext } from '../../NavigationContextProvider';

import * as styles from './styles.module.scss';

const mapLayerTracker = trackEventFactory(MAP_LAYERS_CATEGORY);

const MapLayersTab = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.mapLayersTab' });

  const analyzersEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS]);
  const eventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const spatialFeaturesEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]);
  const subjectGroups = useSelector(selectHydratedSubjectGroupsWithLastPositionTime);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);

  const { navigationData, setNavigationData } = useContext(NavigationContext);

  const defaultActiveKey = useMemo(() => {
    if (subjectsEnabled) {
      return TAB_KEYS.SUBJECTS;
    } else if (spatialFeaturesEnabled) {
      return TAB_KEYS.FEATURES;
    } else if (analyzersEnabled) {
      return TAB_KEYS.ANALYZERS;
    }
    return TAB_KEYS.EVENTS;
  }, [analyzersEnabled, spatialFeaturesEnabled, subjectsEnabled]);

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

  const subjectIDs = useMemo(() => getUniqueSubjectGroupSubjectIDs(...subjectGroups), [subjectGroups]);

  const onClearAllMapLayers = () => {
    // We don't want to clear the map features.
    dispatch(hideSubjects(...subjectIDs));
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
  return <>
    <Tabs
        activeKey={activeKey}
        aria-labelledby={SIDEBAR_PANEL_HEADING_ID}
        className={styles.tabs}
        onSelect={setActiveKey}
        variant="underline"
      >
      {subjectsEnabled && <Tab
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
  </>;
};

export default MapLayersTab;
