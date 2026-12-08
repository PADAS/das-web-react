import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { hideSubjects, showSubjects } from '../../../ducks/map-layer-filter';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen } from '../../../test-utils';
import { TrackerContext } from '../../../utils/analytics';

import SubjectsVisibilityCheckbox from './';

const SUBJECTS = [{ id: 'ranger-1' }, { id: 'ranger-2' }];

describe('SideBar - SubjectsManager - SubjectsVisibilityCheckbox', () => {
  let store;
  let track;

  beforeEach(() => {
    track = jest.fn();
  });

  const renderSubjectsVisibilityCheckbox = (hiddenSubjectIDs = []) => {
    store = mockStore({ data: { mapLayerFilter: { hiddenSubjectIDs } }, view: {} });

    return render(<Provider store={store}>
      <TrackerContext.Provider value={{ track }}>
        <SubjectsVisibilityCheckbox aria-label="Show Rangers on the map" subjects={SUBJECTS} />
      </TrackerContext.Provider>
    </Provider>);
  };

  test('is checked while every subject shows on the map', () => {
    renderSubjectsVisibilityCheckbox();

    const checkbox = screen.getByRole('checkbox', { name: 'Show Rangers on the map' });

    expect(checkbox).toBeChecked();
    expect(checkbox).toHaveProperty('indeterminate', false);
  });

  test('is partly checked while only some of the subjects show on the map', () => {
    renderSubjectsVisibilityCheckbox(['ranger-1']);

    const checkbox = screen.getByRole('checkbox', { name: 'Show Rangers on the map' });

    expect(checkbox).not.toBeChecked();
    expect(checkbox).toBePartiallyChecked();
  });

  test('is unchecked while every subject is hidden', () => {
    renderSubjectsVisibilityCheckbox(['ranger-1', 'ranger-2']);

    expect(screen.getByRole('checkbox', { name: 'Show Rangers on the map' })).not.toBeChecked();
  });

  test('hides the subjects when it is unchecked', async () => {
    renderSubjectsVisibilityCheckbox();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show Rangers on the map' }));

    expect(store.getActions()).toEqual([hideSubjects('ranger-1', 'ranger-2')]);
    expect(track).toHaveBeenCalledWith('Hide subjects on the map', '2');
  });

  test('shows every subject when it is checked', async () => {
    renderSubjectsVisibilityCheckbox(['ranger-1']);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show Rangers on the map' }));

    expect(store.getActions()).toEqual([showSubjects('ranger-1', 'ranger-2')]);
    expect(track).toHaveBeenCalledWith('Show subjects on the map', '2');
  });
});
