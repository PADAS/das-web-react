import { Provider } from 'react-redux';
import { Route, Routes } from 'react-router';

import { fetchSubject } from '../../ducks/subjects';
import { fetchSubjectSubtypeSchema } from '../../ducks/subject-subtype-schemas';
import { MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../constants';
import { mockStore } from '../../__test-helpers/MockStore';
import { render, screen } from '../../test-utils';

import { SidebarScrollProvider } from '../../SidebarScrollContext';

import SubjectsManager from './';

jest.mock('../../ducks/subjects', () => ({
  ...jest.requireActual('../../ducks/subjects'),
  fetchSubject: jest.fn(),
}));
jest.mock('../../ducks/subject-subtype-schemas', () => ({
  ...jest.requireActual('../../ducks/subject-subtype-schemas'),
  fetchSubjectSubtypeSchema: jest.fn(),
}));

describe('SideBar - SubjectsManager', () => {
  beforeEach(() => {
    fetchSubject.mockImplementation(() => () => new Promise(() => {}));
    fetchSubjectSubtypeSchema.mockImplementation(() => () => {});
  });

  const renderSubjectsManager = (url) => render(
    <Provider store={mockStore({
      data: {
        mapLayerFilter: { hiddenSubjectIDs: [] },
        subjectGroups: [{
          id: 'rangers',
          name: 'Rangers',
          subgroups: [{ id: 'north', name: 'North', subgroups: [], subjects: ['ranger-1'] }],
          subjects: [],
        }],
        subjectGroupsStatus: { error: null, isLoaded: true },
        subjectsStatus: { error: null, isLoaded: true, isLoading: false },
        subjectStore: {
          'ranger-1': { id: 'ranger-1', name: 'Ranger 1', subject_subtype: 'ranger', subject_type: 'person' },
        },
        subjectSubtypeSchemas: {},
        subjectTypes: {
          error: null,
          isLoaded: true,
          types: [{
            display: 'Person',
            subtypes: [{ display: 'Ranger', subject_type: 'person', value: 'ranger' }],
            value: 'person',
          }],
        },
      },
      view: {
        coordinateReferenceSystems: { storedSystems: [] },
        heatmapSubjectIDs: [],
        subjectListFilter: {
          grouped: true,
          sortBy: MAP_LAYER_SORT_VALUES.LAST_UPDATE,
          sortDirection: SORT_DIRECTION.down,
          text: '',
        },
        subjectsTab: { expandedSubjectTreeNodeIds: {}, subjectTypeTabKey: null },
        subjectTrackState: { pinned: [], visible: [] },
        userPreferences: {},
      },
    })}>
      <SidebarScrollProvider>
        <Routes>
          <Route element={<SubjectsManager />} path="/subjects/*" />
        </Routes>
      </SidebarScrollProvider>
    </Provider>,
    { initialEntries: [url] }
  );

  test('shows the Subjects tab at its root', () => {
    renderSubjectsManager('/subjects');

    expect(screen.getByRole('tablist', { name: 'Subject types' })).toBeInTheDocument();
  });

  test('shows the page of the subject group in the URL', () => {
    renderSubjectsManager('/subjects/groups/north');

    expect(screen.getByRole('heading', { level: 2, name: 'North' })).toBeVisible();
  });

  test('shows the page of the subject in the URL', () => {
    renderSubjectsManager('/subjects/ranger-1');

    expect(screen.getByRole('heading', { level: 2, name: 'Ranger 1' })).toBeVisible();
  });

  test('sends any other path under the tab back to the tab', () => {
    renderSubjectsManager('/subjects/ranger-1/history');

    expect(screen.getByRole('tablist', { name: 'Subject types' })).toBeInTheDocument();
  });
});
