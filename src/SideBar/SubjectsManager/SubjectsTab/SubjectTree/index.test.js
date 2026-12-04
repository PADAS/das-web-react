import { Provider } from 'react-redux';

import { mockStore } from '../../../../__test-helpers/MockStore';
import { render, screen, within } from '../../../../test-utils';
import { TrackerContext } from '../../../../utils/analytics';

import SubjectTree from './';

const makeSubject = (id, subjectType) => ({ id, name: id, subject_subtype: id, subject_type: subjectType });

const makeSubjectTypeTree = (value, display, subjects) => ({
  childGroups: [{
    childGroups: [{
      childGroups: [],
      childSubjects: subjects,
      id: `${value}/${value}-group/${value}-subgroup`,
      name: `${display} subgroup`,
      subjectGroupId: `${value}-subgroup`,
      subjects,
    }],
    childSubjects: [],
    id: `${value}/${value}-group`,
    name: `${display} group`,
    subjectGroupId: `${value}-group`,
    subjects,
  }],
  childSubjects: [],
  id: value,
  name: display,
  subjects,
});

describe('SideBar - SubjectsManager - SubjectsTab - SubjectTree', () => {
  const ranger = makeSubject('ranger', 'person');
  const truck = makeSubject('truck', 'vehicle');

  const personSubjectType = { display: 'Person', value: 'person' };
  const personSubjectTypeTree = makeSubjectTypeTree('person', 'Person', [ranger]);
  const vehicleSubjectTypeTree = makeSubjectTypeTree('vehicle', 'Vehicle', [truck]);

  let isSubjectListGrouped;

  beforeEach(() => {
    isSubjectListGrouped = true;
  });

  const renderSubjectTree = (props = {}) => render(
    <Provider store={mockStore({
      data: { mapLayerFilter: { hiddenSubjectIDs: [] } },
      view: {
        heatmapSubjectIDs: [],
        subjectListFilter: { grouped: isSubjectListGrouped },
        subjectsTab: { expandedSubjectTreeNodeIds: {}, subjectTypeTabKey: null },
        subjectTrackState: { pinned: [], visible: [] },
      },
    })}>
      <TrackerContext.Provider value={{ track: jest.fn() }}>
        <SubjectTree
          isInitiallyExpanded={false}
          subjects={[ranger]}
          subjectType={personSubjectType}
          subjectTypeTrees={[personSubjectTypeTree]}
          {...props}
        />
      </TrackerContext.Provider>
    </Provider>
  );

  const getRowTexts = () => within(screen.getByRole('list', { name: 'Subjects' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);

  test('leads the subject groups of a type with a row for all its subjects', () => {
    renderSubjectTree();

    expect(getRowTexts()).toEqual(['All Person', 'Person group']);
    expect(screen.getByRole('checkbox', { name: 'Show All Person on the map' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Show the track of All Person' })).toBeInTheDocument();
  });

  test('lists the subjects of a type in no group after its subject groups', () => {
    const loneRanger = makeSubject('lone-ranger', 'person');

    renderSubjectTree({
      subjects: [ranger, loneRanger],
      subjectTypeTrees: [{ ...personSubjectTypeTree, childSubjects: [loneRanger] }],
    });

    const visibilityCheckboxes = within(screen.getByRole('list', { name: 'Subjects' })).getAllByRole('checkbox');

    expect(visibilityCheckboxes).toHaveLength(3);
    expect(visibilityCheckboxes[0]).toHaveAccessibleName('Show All Person on the map');
    expect(visibilityCheckboxes[1]).toHaveAccessibleName('Show Person group on the map');
    expect(visibilityCheckboxes[2]).toHaveAccessibleName('Show lone-ranger on the map');
  });

  test('lists each subject type as a row of its own on the Other tab', () => {
    renderSubjectTree({
      subjects: [ranger, truck],
      subjectType: null,
      subjectTypeTrees: [personSubjectTypeTree, vehicleSubjectTypeTree],
    });

    expect(getRowTexts()).toEqual(['Person', 'Vehicle']);
    expect(screen.queryByText(/^All /)).not.toBeInTheDocument();
  });

  test('lists only the subjects when the list is not grouped', () => {
    isSubjectListGrouped = false;

    renderSubjectTree({ subjects: [ranger, truck], subjectType: null, subjectTypeTrees: [] });

    expect(getRowTexts()).toEqual(['ranger', 'truck']);
    expect(screen.queryByRole('button', { name: /^Contents of/ })).not.toBeInTheDocument();
  });

  test('expands every row while searching', () => {
    renderSubjectTree({ isInitiallyExpanded: true });

    expect(screen.getByRole('button', { name: 'Contents of Person group' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Contents of Person subgroup' }))
      .toHaveAttribute('aria-expanded', 'true');
  });
});
