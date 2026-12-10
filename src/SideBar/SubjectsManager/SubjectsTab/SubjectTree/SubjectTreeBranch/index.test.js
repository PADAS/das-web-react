import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../../../../../__test-helpers/MockStore';
import { render, screen, waitFor, within } from '../../../../../test-utils';
import { setSubjectTreeNodeExpanded } from '../../../../../ducks/subjects-tab';
import { TrackerContext } from '../../../../../utils/analytics';

import SubjectTreeBranch from './';

const LocationDisplay = () => {
  const location = useLocation();

  return <p data-testid="subjectTreeBranch-location">{location.pathname}</p>;
};

const makeSubject = (id, name) => ({ id, name, subject_subtype: 'ranger', subject_type: 'person' });

describe('SideBar - SubjectsManager - SubjectsTab - SubjectTree - SubjectTreeBranch', () => {
  let personTypeNode;
  let rangersGroupNode;
  let store;
  let track;

  beforeEach(() => {
    const ranger1 = makeSubject('ranger-1', 'Ranger 1');
    const ranger2 = makeSubject('ranger-2', 'Ranger 2');

    rangersGroupNode = {
      childGroups: [{
        childGroups: [],
        childSubjects: [ranger2],
        id: 'person/rangers/north',
        name: 'North',
        subjectGroupId: 'north',
        subjects: [ranger2],
      }],
      childSubjects: [ranger1],
      id: 'person/rangers',
      name: 'Rangers',
      subjectGroupId: 'rangers',
      subjects: [ranger1, ranger2],
    };
    personTypeNode = {
      childGroups: [rangersGroupNode],
      childSubjects: [],
      id: 'person',
      name: 'Person',
      subjects: [ranger1, ranger2],
    };
    store = {
      data: { mapLayerFilter: { hiddenSubjectIDs: [] } },
      view: {
        heatmapSubjectIDs: [],
        subjectsTab: { expandedSubjectTreeNodeIds: {}, subjectTypeTabKey: null },
        subjectTrackState: { pinned: [], visible: [] },
      },
    };
    track = jest.fn();
  });

  const renderSubjectTreeBranch = (props = {}) => {
    const mockedStore = mockStore(store);

    return {
      ...render(
        <Provider store={mockedStore}>
          <TrackerContext.Provider value={{ track }}>
            <ul>
              <SubjectTreeBranch isInitiallyExpanded={false} level={0} node={rangersGroupNode} {...props} />
            </ul>

            <LocationDisplay />
          </TrackerContext.Provider>
        </Provider>,
        { initialEntries: ['/subjects'] }
      ),
      mockedStore,
    };
  };

  const getExpandButton = (name) => screen.getByRole('button', { name: `Contents of ${name}` });

  test('starts collapsed', () => {
    renderSubjectTreeBranch();

    expect(getExpandButton('Rangers')).toHaveAttribute('aria-expanded', 'false');
    expect(getExpandButton('Rangers')).not.toHaveAttribute('aria-controls');
    expect(screen.queryByText('North')).not.toBeInTheDocument();
  });

  test('expands to show the groups under it, then its own subjects, when the user clicks its expander', async () => {
    renderSubjectTreeBranch();

    await userEvent.click(getExpandButton('Rangers'));

    const childList = document.getElementById(getExpandButton('Rangers').getAttribute('aria-controls'));

    expect(getExpandButton('Rangers')).toHaveAttribute('aria-expanded', 'true');
    expect(within(childList).getAllByRole('listitem').map((listItem) => listItem.textContent)).toEqual([
      expect.stringContaining('North'),
      expect.stringContaining('Ranger 1'),
    ]);
    expect(track).toHaveBeenCalledWith('Expand a subject list row');
  });

  test('collapses again', async () => {
    renderSubjectTreeBranch();

    await userEvent.click(getExpandButton('Rangers'));
    await userEvent.click(getExpandButton('Rangers'));

    expect(getExpandButton('Rangers')).toHaveAttribute('aria-expanded', 'false');

    await waitFor(() => expect(screen.queryByText('North')).not.toBeInTheDocument());
    expect(track).toHaveBeenCalledWith('Collapse a subject list row');
  });

  test('lists the subject groups of a subject type', async () => {
    renderSubjectTreeBranch({ node: personTypeNode });

    await userEvent.click(getExpandButton('Person'));

    expect(screen.getByRole('link', { name: 'Rangers' })).toBeVisible();
  });

  test('does nothing when the user clicks a subject type row outside its controls', async () => {
    renderSubjectTreeBranch({ node: personTypeNode });

    await userEvent.click(screen.getByText('Person'));

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(getExpandButton('Person')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('subjectTreeBranch-location')).toHaveTextContent(/^\/subjects$/);
  });

  test('indents its children one level deeper', async () => {
    renderSubjectTreeBranch({ level: 1 });

    await userEvent.click(getExpandButton('Rangers'));

    expect(screen.getByRole('link', { name: 'Rangers' }).parentElement)
      .toHaveStyle({ '--subject-tree-level': '1' });
    expect(screen.getByRole('link', { name: 'North' }).parentElement)
      .toHaveStyle({ '--subject-tree-level': '2' });
  });

  test('links a subject group to its page', async () => {
    renderSubjectTreeBranch();

    await userEvent.click(screen.getByRole('link', { name: 'Rangers' }));

    expect(screen.getByTestId('subjectTreeBranch-location')).toHaveTextContent('/subjects/groups/rangers');
    expect(track).toHaveBeenCalledWith('Open a subject group');
  });

  test('opens the page of a subject group when the user clicks its row outside its controls', async () => {
    renderSubjectTreeBranch();

    await userEvent.click(screen.getByRole('link', { name: 'Rangers' }).parentElement);

    expect(screen.getByTestId('subjectTreeBranch-location')).toHaveTextContent('/subjects/groups/rangers');
    expect(getExpandButton('Rangers')).toHaveAttribute('aria-expanded', 'false');
    expect(track).toHaveBeenCalledWith('Open a subject group');
  });

  test('does not open the page of a subject group when the user clicks a control of its row', async () => {
    renderSubjectTreeBranch();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show Rangers on the map' }));
    await userEvent.click(screen.getByRole('button', { name: 'Show the tracks of Rangers' }));
    await userEvent.click(getExpandButton('Rangers'));

    expect(screen.getByTestId('subjectTreeBranch-location')).toHaveTextContent(/^\/subjects$/);
  });

  test('remembers that the user expanded or collapsed it', async () => {
    const { mockedStore } = renderSubjectTreeBranch();

    await userEvent.click(getExpandButton('Rangers'));
    await userEvent.click(getExpandButton('Rangers'));

    expect(mockedStore.getActions()).toEqual([
      setSubjectTreeNodeExpanded('person/rangers', true),
      setSubjectTreeNodeExpanded('person/rangers', false),
    ]);
  });

  test('starts expanded when the user expanded it before', () => {
    store.view.subjectsTab.expandedSubjectTreeNodeIds = { 'person/rangers': true };

    renderSubjectTreeBranch();

    expect(getExpandButton('Rangers')).toHaveAttribute('aria-expanded', 'true');
    expect(getExpandButton('North')).toHaveAttribute('aria-expanded', 'false');
  });

  test('starts expanded while searching, leaving the rows the user expanded as they were', async () => {
    const { mockedStore } = renderSubjectTreeBranch({ isInitiallyExpanded: true });

    expect(getExpandButton('Rangers')).toHaveAttribute('aria-expanded', 'true');
    expect(getExpandButton('North')).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(getExpandButton('North'));

    expect(getExpandButton('North')).toHaveAttribute('aria-expanded', 'false');
    expect(mockedStore.getActions()).toEqual([]);
  });
});
