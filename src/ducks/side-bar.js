// Actions
export const SET_IS_NAVIGATION_MENU_EXPANDED = 'SIDE_BAR.SET_IS_NAVIGATION_MENU_EXPANDED';
export const SET_SHOW_SIDE_BAR = 'SIDE_BAR.SET_SHOW_SIDE_BAR';

// Action creators
export const showSideBar = () => (dispatch) => {
  dispatch({ payload: { showSideBar: true }, type: SET_SHOW_SIDE_BAR });
};

export const hideSideBar = () => (dispatch) => {
  dispatch({ payload: { showSideBar: false }, type: SET_SHOW_SIDE_BAR });
};

export const setIsNavigationMenuExpanded = (isNavigationMenuExpanded) => ({
  payload: { isNavigationMenuExpanded },
  type: SET_IS_NAVIGATION_MENU_EXPANDED,
});

// Reducer
export const INITIAL_STATE = { isNavigationMenuExpanded: false, showSideBar: true };

const sideBarReducer = (state = INITIAL_STATE, { type, payload }) => {
  switch (type) {
  case SET_IS_NAVIGATION_MENU_EXPANDED:
    return { ...state, isNavigationMenuExpanded: payload.isNavigationMenuExpanded };

  case SET_SHOW_SIDE_BAR:
    return { ...state, showSideBar: payload.showSideBar };

  default:
    return state;
  }
};

export default sideBarReducer;
