import { useState } from 'react';
import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { displayReportsOnMapState, hideSubjects } from '../../ducks/map-layer-filter';
import { fetchFeaturesets } from '../../ducks/features';
import { INITIAL_TRACK_STATE, updateHeatmapSubjects, updateTrackState } from '../../ducks/map-ui';
import { mockStore } from '../../__test-helpers/MockStore';
import { NavigationContext } from '../../NavigationContextProvider';
import { PERMISSION_KEYS, PERMISSIONS, PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { render, screen } from '../../test-utils';

import MapLayersTab from './';

jest.mock('../../ducks/features', () => ({
  ...jest.requireActual('../../ducks/features'),
  fetchFeaturesets: jest.fn(),
}));

jest.mock('../../ducks/map-layer-filter', () => ({
  ...jest.requireActual('../../ducks/map-layer-filter'),
  displayReportsOnMapState: jest.fn(),
  hideSubjects: jest.fn(),
}));

jest.mock('../../ducks/map-ui', () => ({
  ...jest.requireActual('../../ducks/map-ui'),
  updateHeatmapSubjects: jest.fn(),
  updateTrackState: jest.fn(),
}));

describe('SideBar - MapLayersTab', () => {
  let store;
  beforeEach(() => {
    displayReportsOnMapState.mockImplementation(() => () => {});
    fetchFeaturesets.mockImplementation(() => () => {});
    hideSubjects.mockImplementation(() => () => {});
    updateHeatmapSubjects.mockImplementation(() => () => {});
    updateTrackState.mockImplementation(() => () => {});

    store = {
      data: {
        analyzersStatus: { error: null, isLoaded: true },
        featureSets: {
          data: [],
        },
        featureSetsStatus: { error: null, isLoaded: true },
        mapLayerFilter: {
          hiddenFeatureIDs: [],
          hiddenSubjectIDs: [],
          text: '',
        },
        subjectGroups: [],
        subjectGroupsStatus: { error: null, isLoaded: true },
        subjectsStatus: { error: null, isLoaded: true, isLoading: false },
        subjectStore: {},
        user: {
          permissions: {
            [PERMISSION_KEYS.EVENTS]: [PERMISSIONS.READ],
          },
        },
      },
      view: {
        heatmapSubjectIDs: [],
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.ANALYZERS]: true,
          [SYSTEM_CONFIG_FLAGS.EVENTS]: true,
          [SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES]: true,
          [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        },
      },
    };
  });

  const renderMapLayersTab = (props) => render(
    <Provider store={mockStore(store)}>
      <MapLayersTab {...props} />
    </Provider>
  );

  test('shows all tabs and subjects is the default active key', async () => {
    renderMapLayersTab();

    const subjectsTab = screen.getByRole('tab', { name: 'Subjects' });

    expect(subjectsTab).toBeVisible();
    expect(subjectsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Features' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Analyzers' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Events' })).toBeVisible();
  });

  test('shows a loading skeleton in the features tab until the feature sets have loaded', async () => {
    store.data.featureSetsStatus.isLoaded = false;
    renderMapLayersTab();

    await userEvent.click(screen.getByRole('tab', { name: 'Features' }));

    expect(screen.getByText('Loading features')).toBeInTheDocument();
    expect(screen.getByTestId('featuresTabSkeleton')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Show all features' })).not.toBeInTheDocument();
  });

  test('shows the features tab once the feature sets have loaded', async () => {
    renderMapLayersTab();

    await userEvent.click(screen.getByRole('tab', { name: 'Features' }));

    expect(screen.queryByText('Loading features')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Show all features' })).toBeInTheDocument();
  });

  test('shows the features tab with an error once the feature sets request fails', async () => {
    store.data.featureSetsStatus.error = new Error('Network Error');
    renderMapLayersTab();

    await userEvent.click(screen.getByRole('tab', { name: 'Features' }));

    expect(screen.queryByText('Loading features')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent("The features couldn't be loaded.");
    expect(screen.getByRole('checkbox', { name: 'Show all features' })).toBeInTheDocument();
  });

  test('fetches the feature sets again when the user retries after a failure', async () => {
    store.data.featureSetsStatus.error = new Error('Network Error');
    renderMapLayersTab();

    await userEvent.click(screen.getByRole('tab', { name: 'Features' }));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(fetchFeaturesets).toHaveBeenCalledTimes(1);
  });

  test('hides the subjects tab if subjects are not enabled in the system configuration', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS] = false;
    renderMapLayersTab();

    const featuresTab = screen.getByRole('tab', { name: 'Features' });

    expect(screen.queryByRole('tab', { name: 'Subjects' })).toBeNull();
    expect(featuresTab).toBeVisible();
    expect(featuresTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Analyzers' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Events' })).toBeVisible();
  });

  test('hides the features tab if features are not enabled in the system configuration', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES] = false;
    renderMapLayersTab();

    expect(screen.getByRole('tab', { name: 'Subjects' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Features' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Analyzers' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Events' })).toBeVisible();
  });

  test('hides the analyzers tab if analyzers are not enabled in the system configuration', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS] = false;
    renderMapLayersTab();

    expect(screen.getByRole('tab', { name: 'Subjects' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Features' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Analyzers' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Events' })).toBeVisible();
  });

  test('hides the events tab if events are not enabled in the system configuration', async () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
    renderMapLayersTab();

    expect(screen.getByRole('tab', { name: 'Subjects' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Features' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Analyzers' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Events' })).toBeNull();
  });

  test('clears all map layers when the clear all map layers button is clicked', async () => {
    renderMapLayersTab();

    expect(hideSubjects).not.toHaveBeenCalled();
    expect(displayReportsOnMapState).not.toHaveBeenCalled();
    expect(updateHeatmapSubjects).not.toHaveBeenCalled();
    expect(updateTrackState).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Clear all map layers' }));

    expect(hideSubjects).toHaveBeenCalledTimes(1);
    expect(displayReportsOnMapState).toHaveBeenCalledTimes(1);
    expect(displayReportsOnMapState).toHaveBeenCalledWith(false);
    expect(updateHeatmapSubjects).toHaveBeenCalledTimes(1);
    expect(updateHeatmapSubjects).toHaveBeenCalledWith([]);
    expect(updateTrackState).toHaveBeenCalledTimes(1);
    expect(updateTrackState).toHaveBeenCalledWith(INITIAL_TRACK_STATE);
  });

  describe('when a navigation asks for a tab', () => {
    const NavigationDataProvider = ({ children, initialNavigationData }) => {
      const [navigationData, setNavigationData] = useState(initialNavigationData);

      return <NavigationContext.Provider value={{ navigationData, setNavigationData }}>
        <button onClick={() => setNavigationData({ mapLayersTab: 'features' })} type="button">Ask for features</button>

        {children}
      </NavigationContext.Provider>;
    };

    const tree = ({ initialNavigationData, isShown = true }) => <Provider store={mockStore(store)}>
      <NavigationDataProvider initialNavigationData={initialNavigationData}>
        {isShown && <MapLayersTab />}
      </NavigationDataProvider>
    </Provider>;

    test('selects the tab asked for', () => {
      render(tree({ initialNavigationData: { mapLayersTab: 'events' } }));

      expect(screen.getByRole('tab', { name: 'Events' })).toHaveAttribute('aria-selected', 'true');
    });

    test('ignores a tab it does not have', () => {
      render(tree({ initialNavigationData: { mapLayersTab: 'settings' } }));

      expect(screen.getByRole('tab', { name: 'Subjects' })).toHaveAttribute('aria-selected', 'true');
    });

    test('selects the tab asked for again after the user picked another one', async () => {
      render(tree({ initialNavigationData: { mapLayersTab: 'features' } }));

      await userEvent.click(screen.getByRole('tab', { name: 'Events' }));

      expect(screen.getByRole('tab', { name: 'Events' })).toHaveAttribute('aria-selected', 'true');

      await userEvent.click(screen.getByRole('button', { name: 'Ask for features' }));

      expect(screen.getByRole('tab', { name: 'Features' })).toHaveAttribute('aria-selected', 'true');
    });

    test('opens its default tab when shown again without a new request', () => {
      const { rerender } = render(tree({ initialNavigationData: { mapLayersTab: 'events' } }));

      rerender(tree({ initialNavigationData: { mapLayersTab: 'events' }, isShown: false }));
      rerender(tree({ initialNavigationData: { mapLayersTab: 'events' } }));

      expect(screen.getByRole('tab', { name: 'Subjects' })).toHaveAttribute('aria-selected', 'true');
    });
  });

  describe('with the Subjects tab of the subject schemas preview', () => {
    beforeEach(() => {
      store.view.systemConfig.previewFeatures = { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true };
    });

    test('puts the subjects last and opens on the first of the other layers', () => {
      renderMapLayersTab();

      expect(screen.getAllByRole('tab').map((tab) => tab.textContent))
        .toEqual(['Features', 'Analyzers', 'Events', 'Subjects']);
      expect(screen.getByRole('tab', { name: 'Features' })).toHaveAttribute('aria-selected', 'true');
    });

    test('opens on the subjects when no other layer is enabled', () => {
      store.view.systemConfig[SYSTEM_CONFIG_FLAGS.ANALYZERS] = false;
      store.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS] = false;
      store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SPATIAL_FEATURES] = false;
      renderMapLayersTab();

      expect(screen.getByRole('tab', { name: 'Subjects' })).toHaveAttribute('aria-selected', 'true');
    });

    test('shows a single row for every subject, with no search', async () => {
      renderMapLayersTab();

      await userEvent.click(screen.getByRole('tab', { name: 'Subjects' }));

      expect(screen.getByRole('heading', { name: 'Subjects' })).toBeVisible();
      expect(screen.queryByRole('searchbox')).toBeNull();
    });

    test('clears the subjects in no group too', async () => {
      store.data.subjectStore = {
        'gearset-1': { id: 'gearset-1', subject_subtype: 'ropeless_buoy_gearset' },
        'ranger-1': { id: 'ranger-1', subject_subtype: 'ranger' },
      };
      renderMapLayersTab();

      await userEvent.click(screen.getByRole('button', { name: 'Clear all map layers' }));

      expect(hideSubjects).toHaveBeenCalledWith('ranger-1');
    });
  });
});
