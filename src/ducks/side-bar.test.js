import sideBarReducer, { INITIAL_STATE, setIsNavigationMenuExpanded } from './side-bar';

describe('ducks - side-bar', () => {
  test('starts with the navigation menu collapsed', () => {
    expect(sideBarReducer(undefined, { type: 'UNKNOWN' }).isNavigationMenuExpanded).toBe(false);
  });

  test('expands the navigation menu', () => {
    expect(sideBarReducer(INITIAL_STATE, setIsNavigationMenuExpanded(true)))
      .toEqual({ ...INITIAL_STATE, isNavigationMenuExpanded: true });
  });

  test('collapses the navigation menu', () => {
    expect(sideBarReducer({ ...INITIAL_STATE, isNavigationMenuExpanded: true }, setIsNavigationMenuExpanded(false)))
      .toEqual(INITIAL_STATE);
  });
});
