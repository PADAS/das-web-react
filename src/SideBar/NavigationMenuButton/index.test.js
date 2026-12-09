import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../../__test-helpers/MockStore';
import { NAVIGATION_MENU_BUTTON_ID, NAVIGATION_MENU_ID } from '../../constants';
import { render, screen } from '../../test-utils';
import { SET_IS_NAVIGATION_MENU_EXPANDED, setIsNavigationMenuExpanded } from '../../ducks/side-bar';

import NavigationMenuButton from './';

describe('SideBar - NavigationMenuButton', () => {
  let store;
  beforeEach(() => {
    store = { view: { sideBar: { isNavigationMenuExpanded: false, showSideBar: true } } };
  });

  const getButton = () => screen.getByRole('button', { name: 'Main menu' });

  const navigationMenuActions = (mockedStore) => mockedStore.getActions()
    .filter((action) => action.type === SET_IS_NAVIGATION_MENU_EXPANDED);

  const renderNavigationMenuButton = (props) => {
    const mockedStore = mockStore(store);
    render(<Provider store={mockedStore}>
      <NavigationMenuButton {...props} />
    </Provider>);

    return mockedStore;
  };

  test('names the button in its title too', () => {
    renderNavigationMenuButton();

    expect(getButton()).toHaveAttribute('title', 'Main menu');
  });

  test('controls the navigation menu and is the button its escape key returns focus to', () => {
    renderNavigationMenuButton();

    expect(getButton()).toHaveAttribute('aria-controls', NAVIGATION_MENU_ID);
    expect(getButton()).toHaveAttribute('id', NAVIGATION_MENU_BUTTON_ID);
  });

  test('passes its class name to the button and its icon class name to the icon', () => {
    renderNavigationMenuButton({ className: 'buttonClass', iconClassName: 'iconClass' });

    expect(getButton()).toHaveClass('buttonClass');
    expect(getButton().querySelector('svg')).toHaveClass('iconClass');
  });

  test('shows the icon it is given in place of its own, such as the top bar hamburger', () => {
    renderNavigationMenuButton({ children: <svg className="givenIcon" />, iconClassName: 'iconClass' });

    expect(getButton().querySelector('svg')).toHaveClass('givenIcon');
    expect(getButton().querySelector('svg')).not.toHaveClass('iconClass');
  });

  test('expands the navigation menu when clicked while collapsed', async () => {
    const mockedStore = renderNavigationMenuButton();

    expect(getButton()).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(getButton());

    expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(true)]);
  });

  test('collapses the navigation menu when clicked while expanded', async () => {
    store.view.sideBar.isNavigationMenuExpanded = true;
    const mockedStore = renderNavigationMenuButton();

    expect(getButton()).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(getButton());

    expect(navigationMenuActions(mockedStore)).toEqual([setIsNavigationMenuExpanded(false)]);
  });

  test('is disabled while the sidebar is hidden, such as while the user draws an area', () => {
    store.view.sideBar.showSideBar = false;
    renderNavigationMenuButton();

    expect(getButton()).toBeDisabled();
  });
});
